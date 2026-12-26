/**
 * Searches again, by the name printed on cards in the player's language, when a name search found
 * no English name: "Elfes de Llanowar" lists Llanowar Elves (I-11).
 *
 * Card catalog context, browser side. `hooks/useCardSearch` loads this module at the first search
 * that needs it, so it stays out of the builder's first load. It takes two searches: one over the
 * printings in that language gives the cards, one by their English names gives the printings an
 * English search would have listed, under the same filters. A deck therefore stores the same card
 * whichever name was typed.
 *
 * Bare words find a printed name whatever its accents, ligatures and punctuation, and each may be
 * a part of a word: `chemin vers l exil` finds Chemin vers l'exil, and `oeil d ugin` Œil d'Ugin,
 * where `name:/foret/` does not find Forêt (checked on the live endpoint, 2026-12-26).
 *
 * @module scryfall/printed-name-search
 */
import { searchCards } from "./client";
import { exactNameLists } from "./printed-names";
import { pauseFor } from "./search-scan";
import {
  EMPTY_SEARCH_RESPONSE,
  type ScryfallCard,
  type ScryfallSearchResponse,
} from "./types";

/**
 * How long the line must stand before it is searched again, in milliseconds. Quick add searches at
 * each key, and most half-typed names find nothing.
 */
export const TYPING_PAUSE_MS = 400;

/** The name term of the query builders, `name:/…/`; the name itself may hold slashes. */
const NAME_TERM = /(?<=^|\s)name:\/(.+)\/(?=\s|$)/;

/** A bound on the price in dollars, which a printing in another language seldom has. */
const PRICE_TERM = /(?<=^|\s)usd[<>]=\S+\s?/g;

/** Words Scryfall's syntax reads as operators; "or" is also French for gold. */
const OPERATORS: ReadonlySet<string> = new Set(["or", "and", "not"]);

/** The words of a name, without punctuation or operators, as bare search terms. */
function bareWords(name: string): string {
  return name
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word !== "" && !OPERATORS.has(word.toLowerCase()))
    .join(" ");
}

/** The query over the printings in `lang`, or null when the name term leaves no word to look for. */
function queryInLanguage(query: string, lang: string): string | null {
  const words = bareWords(NAME_TERM.exec(query)?.[1] ?? "");
  if (words === "") return null;
  const filtered = query
    .replace(NAME_TERM, () => words)
    .replaceAll(PRICE_TERM, "")
    .trim();
  return `lang:${lang} unique:cards ${filtered}`;
}

/**
 * Lists the cards whose name printed in `lang` holds the words of the query's name term.
 *
 * Only the twenty most played are listed, one exact-name search's worth: a name typed in full
 * finds one or two. `total_cards` still counts them all.
 *
 * @param query - a query with a `name:/…/` term that found no card
 * @param lang - Scryfall language code, not `"en"`
 * @param signal - gives the search up before it is sent, when the player types on
 * @returns the cards, in the printing their English name finds; an empty page when there is none
 * @throws {ScryfallApiError} or a network error when a search did not answer
 * @throws {DOMException} an `AbortError` when the search is given up
 */
export async function searchPrintedName(
  query: string,
  lang: string,
  signal: AbortSignal
): Promise<ScryfallSearchResponse> {
  const inLanguage = queryInLanguage(query, lang);
  if (inLanguage === null) return EMPTY_SEARCH_RESPONSE;
  await pauseFor(TYPING_PAUSE_MS, signal);

  const printed = await searchCards(inLanguage, 1, true);
  const names = printed.data.map((card) => card.name);
  const [terms] = exactNameLists(names);
  if (terms === undefined) return EMPTY_SEARCH_RESPONSE;

  const english = await searchCards(
    query.replace(NAME_TERM, () => `(${terms})`)
  );
  const byName = new Map(english.data.map((card) => [card.name, card]));
  const cards = names.flatMap((name): ScryfallCard[] => {
    const card = byName.get(name);
    return card ? [card] : [];
  });
  const isWhole = exactNameLists(names).length === 1;
  return {
    ...english,
    data: cards,
    has_more: false,
    total_cards: isWhole ? cards.length : printed.total_cards,
  };
}
