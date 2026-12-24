/**
 * Asks the card catalog which set each owned printing is from (I-06).
 *
 * Collection context, application. One call is one question, so the caller
 * shows its progress and stops between two of them.
 *
 * @module collection/printing-sets-reader
 */
import { isScryfallId } from "@/lib/scryfall/scryfall-id";
import type { CardSet, PrintingSets } from "./collection-sets";
import {
  CATALOG_BATCH_SIZE,
  type CatalogPrinting,
  type PrintingCatalog,
} from "./import/printing-catalog";

function setOf({ setCode, setName }: CatalogPrinting): CardSet | null {
  return setCode === "" ? null : { code: setCode, name: setName };
}

/**
 * Reads the sets of the first {@link CATALOG_BATCH_SIZE} printings of a list.
 *
 * An id that does not have the shape of Scryfall's, which an old row may hold,
 * is answered `null` without being asked: Scryfall refuses a whole question for
 * one of them.
 *
 * @param ids - the Scryfall ids of the printings still to read, each once
 * @returns the answers; an id beyond the first batch is absent
 * @throws when the catalog did not answer: nothing is known of any of them
 */
export async function readNextPrintingSets(
  ids: readonly string[],
  catalog: PrintingCatalog
): Promise<PrintingSets> {
  const batch = ids.slice(0, CATALOG_BATCH_SIZE);
  const answers = new Map<string, CardSet | null>(
    batch.map((id) => [id, null])
  );
  const asks = batch.filter(isScryfallId).map((scryfallId) => ({ scryfallId }));
  if (asks.length === 0) return answers;
  for (const printing of await catalog.find(asks)) {
    answers.set(printing.scryfallId, setOf(printing));
  }
  return answers;
}
