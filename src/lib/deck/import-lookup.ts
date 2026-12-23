/**
 * Looks up the cards of a decklist on Scryfall: first the printings its lines
 * name, then, by name, every line that names none or whose printing was not
 * found (I-62 slice 1, I-57 requirement 3.2).
 *
 * Deck building. The one lookup of every import: pasted text, files and URLs. Asking for the printings first spares a name request for each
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
 * Matches a decklist's lines with cards already found, asking Scryfall nothing.
 *
 * @param lines - the decklist's lines
 * @param cards - the cards found for them; of two with the same name, a line without a printing
 *   takes the last
 * @param printings - the printings found among those the lines name
 * @returns the lookup of those lines: the names no card answers, and the lines that fell back
 */
export function matchLines(
  lines: readonly DecklistLine[],
  cards: readonly ScryfallCard[],
  printings: NamedPrintings
): DecklistLookup {
  const byName = lines.filter((line) => !printingOfLine(line, printings));
  const nameIndex = buildScryfallNameIndex(cards);
  return {
    cards,
    printings,
    missingNames: getUnmatchedImportedNames(
      byName.map((line) => line.name),
      nameIndex
    ),
    fallbacks: distinctLines(
      byName
        .filter(namesPrinting)
        .filter((line) => nameIndex.has(normalizeImportedName(line.name)))
    ),
  };
}

/**
 * Resolves the lines of a decklist.
 *
 * @param lines - the decklist's lines, whatever source they were read from
 * @returns the cards found, the names not found, and the lines that fell back
 *   from their printing to their name
 * @throws {CardLookupError} when a request did not answer
 */
export async function lookUpDecklist(
  lines: readonly DecklistLine[]
): Promise<DecklistLookup> {
  const printings = await fetchPrintings(lines);
  const inPrinting: ScryfallCard[] = [];
  const names = new Set<string>();
  for (const line of lines) {
    const card = printingOfLine(line, printings);
    if (card) inPrinting.push(card);
    else names.add(line.name);
  }
  const foundByName = await fetchInBatches(
    [...names].map((name) => ({ name }))
  );
  return matchLines(lines, [...inPrinting, ...foundByName], printings);
}
