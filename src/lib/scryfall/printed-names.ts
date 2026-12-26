/**
 * Finds cards by the name printed on them in another language: "Contresort" is Counterspell (I-11).
 *
 * Card catalog context. Scryfall's collection endpoint knows English names only: it answers
 * "Contresort" with `not_found`. Its search does read printed names, and an exact term ignores
 * case, accents, ligatures and the kind of apostrophe: `!"foret"` finds Forêt, `!"Oeil d'Ugin"`
 * finds Œil d'Ugin. Terms join with `or`, so one search looks up a batch of names (all checked on
 * the live endpoints, 2026-12-26). Not responsible for the printing a deck stores: the answer is
 * English names, which the caller looks up as if the player had typed them.
 *
 * @module scryfall/printed-names
 */
import { forEachSequential } from "@/lib/async/sequential";
import { searchCards } from "./client";
import { exactNameTerm } from "./exact-name";
import { foldName } from "./name-closeness";
import { scryfallCollectionLookupNames } from "./name-index";
import type { ScryfallCard } from "./types";

/** Names per search: a page holds 175 cards, far more than twenty exact names find. */
const NAMES_PER_QUERY = 20;

/**
 * Longest list of terms in one search. With its filters the query stays under the 1,000 characters
 * the shared search cache takes (`MAX_SEARCH_QUERY_LENGTH`).
 */
const MAX_TERMS_LENGTH = 900;

/** The English names of the cards that bear each name; a name no card bears is absent. */
export type PrintedNameMatches = ReadonlyMap<string, readonly string[]>;

/**
 * Exact-name terms joined with `or`, as many to a list as one search takes.
 *
 * @param names - card names in any one language; one that no exact term can carry is left out
 */
export function exactNameLists(names: readonly string[]): readonly string[] {
  const lists: string[] = [];
  let terms: string[] = [];
  let length = 0;
  for (const term of new Set(
    names.flatMap((name) => exactNameTerm(name) ?? [])
  )) {
    const added = term.length + " or ".length;
    if (
      terms.length === NAMES_PER_QUERY ||
      (terms.length > 0 && length + added > MAX_TERMS_LENGTH)
    ) {
      lists.push(terms.join(" or "));
      terms = [];
      length = 0;
    }
    terms.push(term);
    length += added;
  }
  if (terms.length > 0) lists.push(terms.join(" or "));
  return lists;
}

/**
 * The folded names a printing goes by: its front face's, as for an English name. Scryfall also
 * answers with cards that bear the name on their back or on their second half; those are not it.
 */
function printedNamesOf(card: ScryfallCard): readonly string[] {
  return [card.printed_name, card.card_faces?.[0]?.printed_name].flatMap(
    (name) => (name ? [foldName(name)] : [])
  );
}

/**
 * Looks up names printed in one language, up to twenty to a search.
 *
 * @param names - the names as the player wrote them; a split or double-faced one goes by its front
 * @param lang - Scryfall language code; `"en"` finds nothing and sends nothing
 * @returns the cards' English names by name written; several when cards share the printed name
 * @throws {ScryfallApiError} or a network error when a search did not answer
 */
export async function findByPrintedNames(
  names: readonly string[],
  lang: string
): Promise<PrintedNameMatches> {
  if (lang === "en") return new Map();
  const englishByPrinted = new Map<string, Set<string>>();
  const lists = exactNameLists(names.flatMap(scryfallCollectionLookupNames));
  await forEachSequential(lists, async (terms) => {
    const page = await searchCards(
      `lang:${lang} unique:cards (${terms})`,
      1,
      true
    );
    for (const card of page.data) {
      for (const printed of printedNamesOf(card)) {
        const english = englishByPrinted.get(printed) ?? new Set();
        englishByPrinted.set(printed, english.add(card.name));
      }
    }
  });
  return new Map(
    names.flatMap((name): [string, readonly string[]][] => {
      const found = scryfallCollectionLookupNames(name)
        .map((written) => englishByPrinted.get(foldName(written)))
        .find((english) => english !== undefined);
      return found ? [[name, [...found]]] : [];
    })
  );
}
