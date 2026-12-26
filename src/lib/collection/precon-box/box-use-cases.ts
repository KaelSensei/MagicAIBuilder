/**
 * Adds a precon's box to a player's collection, and takes it back (I-17, "I
 * bought this precon").
 *
 * Collection context, application. Both are written by the import's own use
 * case (`applyImport`), in one transaction. Each request names the counts the
 * player's page read; when one of them has moved, nothing is written. A request
 * sent twice is therefore refused the second time, without a stored key.
 *
 * @module collection/precon-box/box-use-cases
 */
import {
  applyImport,
  type ImportOutcome,
} from "@/lib/collection/import/apply-import";
import type { NewOwnedCard } from "@/lib/collection/import/import-changes";
import type { CollectionImportStore } from "@/lib/collection/import/import-store";
import { MAX_COLLECTION_QUANTITY } from "@/lib/collection/row-limits";
import { readPreconCards } from "@/lib/precon/precon-cards";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import { getCardImageUri } from "@/lib/scryfall/images";
import { priceUsdOf } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { countsAfterTakingBack, type CopyCounts } from "./box-copies";

/** What became of a box. Only `saved` has written anything. */
export type BoxOutcome =
  | ImportOutcome
  /** A card new to the collection could not be read, so its row could not be written. */
  | { readonly status: "cards-unread" };

/** Whose collection, and which box. */
interface BoxWrite {
  readonly store: CollectionImportStore;
  readonly userId: string;
  /** The box as the catalogue holds it. */
  readonly box: CopyCounts;
  /** The non-foil copies held before the box was added. */
  readonly before: CopyCounts;
}

/**
 * Adds every copy of the box, or none.
 *
 * @param input.reader - reads the cards the player does not own yet, in one batch
 * @throws when the store fails; nothing is written then
 */
export async function addBox({
  store,
  userId,
  box,
  before,
  reader,
}: BoxWrite & { readonly reader: PlatformCardReader }): Promise<BoxOutcome> {
  const newLines: { scryfallId: string; quantity: number }[] = [];
  const update: CountOf[] = [];
  for (const [scryfallId, copies] of box) {
    const from = before.get(scryfallId);
    if (from === undefined) newLines.push({ scryfallId, quantity: copies });
    else update.push({ scryfallId, foil: false, from, to: from + copies });
  }
  if (update.some(({ to }) => to > MAX_COLLECTION_QUANTITY)) {
    return { status: "collection-full" };
  }

  const cards = await readPreconCards(reader, [{ cards: newLines }]);
  const create = newLines.flatMap(({ scryfallId, quantity }) => {
    const card = cards.get(scryfallId);
    return card === undefined ? [] : [newRow(card, quantity)];
  });
  if (create.length < newLines.length) return { status: "cards-unread" };

  return applyImport({ store, userId, changes: { create, update } });
}

/**
 * Takes back what the add put in, and never more (`countsAfterTakingBack`).
 *
 * @param input.now - the non-foil copies the player's page shows now
 * @throws when the store fails; nothing is written then
 */
export function takeBoxBack({
  store,
  userId,
  box,
  before,
  now,
}: BoxWrite & { readonly now: CopyCounts }): Promise<BoxOutcome> {
  const update: CountOf[] = [];
  const remove: { scryfallId: string; foil: false; quantity: number }[] = [];
  for (const [scryfallId, to] of countsAfterTakingBack(box, before, now)) {
    const from = now.get(scryfallId) ?? 0;
    if (to === from) continue;
    if (to === 0) remove.push({ scryfallId, foil: false, quantity: from });
    else update.push({ scryfallId, foil: false, from, to });
  }
  return applyImport({
    store,
    userId,
    changes: { create: [], update, remove },
  });
}

/** One non-foil row's count, before and after. */
interface CountOf {
  readonly scryfallId: string;
  readonly foil: false;
  readonly from: number;
  readonly to: number;
}

/** The row a file import would store for this printing (`scryfallPrintingCatalog`). */
function newRow(card: ScryfallCard, quantity: number): NewOwnedCard {
  return {
    scryfallId: card.id,
    foil: false,
    quantity,
    condition: null,
    name: card.name,
    price: priceUsdOf(card),
    imageUri: getCardImageUri(card, "grid"),
  };
}
