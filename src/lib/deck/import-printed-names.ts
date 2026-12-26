/**
 * Reads the lines of a decklist that name a card as it is printed in the player's language: a
 * pasted "Contresort" becomes Counterspell (I-11).
 *
 * Deck building. It runs after the import's own lookup, on the names that lookup did not find, so
 * a list in English sends no request more. A line read this way is corrected as if the player had
 * written the English name (`import-corrections.ts`): it finds the same card, and keeps its copies,
 * its zone and the printing it names. A name several cards share is never chosen here: the line
 * stays out, with its cards, for the dialog to offer.
 *
 * @module deck/import-printed-names
 */
import {
  buildScryfallNameIndex,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import { logScryfallLookupFailure } from "@/lib/scryfall/log-lookup-failure";
import { findByPrintedNames } from "@/lib/scryfall/printed-names";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { fetchInBatches } from "./batch-fetch";
import {
  correctList,
  correctLookup,
  unfoundLines,
  type PreviewedList,
} from "./import-corrections";
import { lookUpDecklist, type DecklistLookup } from "./import-lookup";
import { decklistLines, printingOfLine } from "./import-printings";

/** A name read in the player's language, and the card it is. */
export interface ReadName {
  readonly typed: string;
  readonly card: string;
}

/** A decklist, its lookup, and what was read in the player's language. */
export interface PrintedNamesReading<List extends PreviewedList> {
  /** The list, each line read this way naming its card in English. */
  readonly list: List;
  readonly lookup: DecklistLookup;
  /** The names read, each once, in the list's order. */
  readonly readNames: readonly ReadName[];
  /** The cards that share a name, by {@link normalizeImportedName}; their lines count as not found. */
  readonly sharedNames: ReadonlyMap<string, readonly ScryfallCard[]>;
}

/** The cards a name can mean, by their English names, for each {@link normalizeImportedName}. */
type Meanings = ReadonlyMap<string, readonly string[]>;

/** Finds a card by its English name; undefined when Scryfall did not give it. */
type CardByName = (englishName: string) => ScryfallCard | undefined;

/** The distinct names the lookup answered by name, not by the printing beside it. */
function namesFoundInEnglish(
  list: PreviewedList,
  lookup: DecklistLookup
): readonly string[] {
  const missing = new Set(lookup.missingNames.map(normalizeImportedName));
  const names = decklistLines(list)
    .filter((line) => !printingOfLine(line, lookup.printings))
    .map((line) => line.name)
    .filter((name) => !missing.has(normalizeImportedName(name)));
  return [...new Set(names)];
}

/**
 * What the list's names mean in `lang`: those not found, then, once one of them is a card, those
 * found in English that are also printed on another card. That card found in English comes first.
 */
async function meaningsIn(
  list: PreviewedList,
  lookup: DecklistLookup,
  lang: string
): Promise<Meanings> {
  const meanings = new Map<string, readonly string[]>();
  for (const [typed, cards] of await findByPrintedNames(
    lookup.missingNames,
    lang
  )) {
    meanings.set(normalizeImportedName(typed), cards);
  }
  if (meanings.size === 0) return meanings;

  const inEnglish = buildScryfallNameIndex(lookup.cards);
  for (const [typed, cards] of await findByPrintedNames(
    namesFoundInEnglish(list, lookup),
    lang
  )) {
    const key = normalizeImportedName(typed);
    const held = inEnglish.get(key)?.name;
    if (held && cards.some((card) => card !== held)) {
      meanings.set(key, [...new Set([held, ...cards])]);
    }
  }
  return meanings;
}

/** The cards of every meaning, in the printing their English names find; those held are not asked. */
async function cardsMeant(
  meanings: Meanings,
  lookup: DecklistLookup
): Promise<CardByName> {
  const held = buildScryfallNameIndex(lookup.cards);
  const wanted = new Set([...meanings.values()].flat());
  const asked = [...wanted].filter(
    (name) => !held.has(normalizeImportedName(name))
  );
  const found = buildScryfallNameIndex(
    await fetchInBatches(asked.map((name) => ({ name })))
  );
  return (name) => {
    const key = normalizeImportedName(name);
    return held.get(key) ?? found.get(key);
  };
}

/** The names several cards share, with those cards. */
function namesShared(
  meanings: Meanings,
  cardNamed: CardByName
): PrintedNamesReading<PreviewedList>["sharedNames"] {
  return new Map(
    [...meanings]
      .filter(([, names]) => names.length > 1)
      .map(([key, names]) => [
        key,
        names.flatMap((name) => cardNamed(name) ?? []),
      ])
  );
}

/**
 * Reads the names the lookup did not find as names printed in `lang`.
 *
 * Requests: none when every name was found, or in English. Else one search per twenty names not
 * found. When that finds a card, the list is in that language at least in part, so the names found
 * in English are searched too, for one that is also another card's printed name; then one
 * collection request per 75 cards read.
 *
 * @param list - the parsed decklist
 * @param lookup - what Scryfall answered for it
 * @param lang - the player's Scryfall language code
 * @throws {ScryfallApiError} {CardLookupError} or a network error when a request did not answer
 */
async function readPrintedNames<List extends PreviewedList>(
  list: List,
  lookup: DecklistLookup,
  lang: string
): Promise<PrintedNamesReading<List>> {
  const meanings =
    lang === "en" || lookup.missingNames.length === 0
      ? new Map<string, readonly string[]>()
      : await meaningsIn(list, lookup, lang);
  if (meanings.size === 0) return asWritten(list, lookup);

  const cardNamed = await cardsMeant(meanings, lookup);
  const sharedNames = namesShared(meanings, cardNamed);
  const read = unfoundLines(list, lookup).flatMap(({ id, name }) => {
    const names = meanings.get(normalizeImportedName(name)) ?? [];
    const card = names.length === 1 ? cardNamed(names[0]) : undefined;
    return card ? [{ id, typed: name, card }] : [];
  });
  const corrections = new Map(read.map(({ id, card }) => [id, card]));
  const corrected = correctList(list, corrections);
  // Left in the lookup, the card found by a shared name would answer its line unasked.
  const cards = lookup.cards.filter(
    ({ name }) => !sharedNames.has(normalizeImportedName(name))
  );
  const readNames = new Map(
    read.map(({ typed, card }) => [
      normalizeImportedName(typed),
      { typed, card: card.name },
    ])
  );
  return {
    list: corrected,
    lookup: correctLookup(corrected, { ...lookup, cards }, corrections),
    readNames: [...readNames.values()],
    sharedNames,
  };
}

/** A decklist nothing was read in: every line stands as its own lookup left it. */
function asWritten<List extends PreviewedList>(
  list: List,
  lookup: DecklistLookup
): PrintedNamesReading<List> {
  return { list, lookup, readNames: [], sharedNames: new Map() };
}

/**
 * Looks up a pasted decklist, in English first, then the names left over in the player's language.
 *
 * The second reading is a help: when it fails, the failure is logged and the list stands as its
 * English names left it, with the French ones among the names not found.
 *
 * @param list - the parsed decklist
 * @param lang - the player's Scryfall language code
 * @throws {CardLookupError} when a request of the English lookup did not answer
 */
export async function lookUpPastedList<List extends PreviewedList>(
  list: List,
  lang: string
): Promise<PrintedNamesReading<List>> {
  const lookup = await lookUpDecklist(decklistLines(list));
  try {
    return await readPrintedNames(list, lookup, lang);
  } catch (error) {
    logScryfallLookupFailure(error, "ImportDialog.printedNames", {
      blocked: "Printed names not asked for during a 429 block",
      failed: "Printed name lookup failed",
    });
    return asWritten(list, lookup);
  }
}
