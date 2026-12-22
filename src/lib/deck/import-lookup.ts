/**
 * Looks up the cards of a parsed decklist on Scryfall: first the printings its
 * lines name, then, by name, every line that names none or whose printing was
 * not found (I-62 slice 1, I-57 requirement 3.2).
 *
 * Deck building. Asking for the printings first spares a name request for each
 * line they answer, so a decklist that names every printing costs no more
 * requests than one that names none.
 *
 * @module deck/import-lookup
 */
import {
  buildScryfallNameIndex,
  getUnmatchedImportedNames,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { fetchInBatches, fetchPrintingsInBatches } from "./batch-fetch";
import {
  decklistLines,
  indexPrintings,
  namesPrinting,
  printedLineText,
  printingOfLine,
  printingsNamed,
  type DecklistLine,
  type NamedPrintings,
  type PrintedLine,
} from "./import-printings";

/** What Scryfall answered for a decklist. */
export interface DecklistLookup {
  /**
   * Every card a line resolved to. The cards found by name come last, so a name
   * index built from the list gives a line without a printing the card its name found.
   */
  readonly cards: readonly ScryfallCard[];
  /** The printings found, for the lines that name them. */
  readonly printings: NamedPrintings;
  /** The names no card answers, each once. */
  readonly missingNames: readonly string[];
  /** The lines whose printing was not found and whose name was, each once. */
  readonly fallbacks: readonly PrintedLine[];
}

/** The cards Scryfall knows under these names, or none, unasked, for no name. */
async function fetchByName(
  names: readonly string[]
): Promise<readonly ScryfallCard[]> {
  return names.length > 0
    ? fetchInBatches(names.map((name) => ({ name })))
    : [];
}

/** The printings Scryfall finds among those the lines name, or none, unasked. */
async function fetchPrintings(
  lines: readonly DecklistLine[]
): Promise<NamedPrintings> {
  const named = printingsNamed(lines);
  return indexPrintings(
    named.length > 0 ? await fetchPrintingsInBatches(named) : []
  );
}

/** Lines written the same, whatever the case, kept once. */
function distinctLines(lines: readonly PrintedLine[]): readonly PrintedLine[] {
  const byText = new Map<string, PrintedLine>();
  for (const line of lines) {
    const key = normalizeImportedName(printedLineText(line));
    if (!byText.has(key)) byText.set(key, line);
  }
  return [...byText.values()];
}

/**
 * Resolves the lines of a parsed decklist.
 *
 * @param parsed - the decklist as the text parser read it
 * @returns the cards found, the names not found, and the lines that fell back
 *   from their printing to their name
 * @throws {CardLookupError} when a request did not answer
 */
export async function lookUpDecklist(
  parsed: Parameters<typeof decklistLines>[0]
): Promise<DecklistLookup> {
  const lines = decklistLines(parsed);
  const printings = await fetchPrintings(lines);
  const inPrinting: ScryfallCard[] = [];
  const goByName: DecklistLine[] = [];
  for (const line of lines) {
    const card = printingOfLine(line, printings);
    if (card) inPrinting.push(card);
    else goByName.push(line);
  }
  const names = [...new Set(goByName.map((line) => line.name))];
  const foundByName = await fetchByName(names);
  const nameIndex = buildScryfallNameIndex(foundByName);
  return {
    cards: [...inPrinting, ...foundByName],
    printings,
    missingNames: getUnmatchedImportedNames(names, nameIndex),
    fallbacks: distinctLines(
      goByName
        .filter(namesPrinting)
        .filter((line) => nameIndex.has(normalizeImportedName(line.name)))
    ),
  };
}
