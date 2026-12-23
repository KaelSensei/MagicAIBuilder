/**
 * From an edited decklist to the change a save makes: the printings its lines name are looked up
 * first, since a row's own printing is known by its id only, then the cards the deck lacks.
 *
 * Deck building. It asks Scryfall through the import's lookup (`import-lookup.ts`), plans with
 * `bulk-edit.ts` and saves nothing. Unlike an import, which takes the card by its name, Bulk Edit
 * refuses a list whose printing is not found: the player asked to change that and nothing else
 * (I-37 requirement 7.6).
 *
 * @module deck/bulk-edit-lookup
 */
import { buildScryfallNameIndex } from "@/lib/scryfall/name-index";
import { fetchInBatches } from "./batch-fetch";
import {
  isEmptyBulkEdit,
  namesToLookUp,
  planBulkEdit,
  resolveBulkEdit,
  type BulkEditRejection,
  type BulkEditResolution,
} from "./bulk-edit";
import type { ImportResult } from "./import";
import { lookUpDecklist, type DecklistLookup } from "./import-lookup";
import {
  decklistLines,
  indexPrintings,
  namesPrinting,
  printedLineText,
} from "./import-printings";
import type { Deck } from "./types";

/** What an edited list comes to: a change to save, a refusal, or nothing to change. */
export type EditedListResolution =
  BulkEditResolution | { readonly status: "unchanged" };

/** Why the lines that name a printing cannot be saved; null when each has its card. */
function printingRejection({
  missingNames,
  fallbacks,
}: DecklistLookup): BulkEditRejection | null {
  if (missingNames.length > 0) {
    return { status: "unknownCards", names: missingNames };
  }
  if (fallbacks.length > 0) {
    return {
      status: "unknownPrintings",
      lines: fallbacks.map(printedLineText),
    };
  }
  return null;
}

/**
 * Resolves an edited decklist against the deck it was exported from.
 *
 * @param deck - the deck, as the player saw it
 * @param parsed - the edited decklist
 * @param onLookUp - told how many cards are looked up, before each lookup; never called when
 *   Scryfall has nothing to answer
 * @returns the edit to save, why it is refused, or that it changes nothing
 * @throws {CardLookupError} when a lookup did not answer
 */
export async function resolveEditedList(
  deck: Deck,
  parsed: ImportResult,
  onLookUp: (count: number) => void
): Promise<EditedListResolution> {
  const printed = decklistLines(parsed).filter(namesPrinting);
  let printings = indexPrintings([]);
  if (printed.length > 0) {
    onLookUp(printed.length);
    const lookup = await lookUpDecklist(printed);
    const rejection = printingRejection(lookup);
    if (rejection) return rejection;
    printings = lookup.printings;
  }

  const plan = planBulkEdit(deck, parsed, printings);
  if (isEmptyBulkEdit(plan)) return { status: "unchanged" };
  const names = namesToLookUp(plan);
  if (names.length > 0) onLookUp(names.length);
  const found =
    names.length > 0
      ? await fetchInBatches(names.map((name) => ({ name })))
      : [];
  return resolveBulkEdit(plan, buildScryfallNameIndex(found), deck.format);
}
