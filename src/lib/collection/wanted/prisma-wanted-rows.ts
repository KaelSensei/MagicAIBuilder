/**
 * What the writes of `WantedItem` rows share: the columns of a wish, the lock on a list's order and
 * the free places in it.
 *
 * Collection context, infrastructure: the parts of `prisma-wanted-item-store.ts` and
 * `prisma-wanted-many.ts`. Each runs in its caller's transaction.
 *
 * @module collection/wanted/prisma-wanted-rows
 */
import type { Prisma } from "@prisma/client";
import type { NewWantedItem } from "./wanted-item-store";
import { wishKeyOf } from "./wish-key";

/** The columns a wish writes, by name: a caller's item may carry its id and its place too. */
export const columnsOf = (item: NewWantedItem) => ({
  wishKey: wishKeyOf(item),
  oracleId: item.oracleId,
  cardName: item.cardName,
  scryfallId: item.scryfallId,
  setCode: item.setCode,
  collectorNumber: item.collectorNumber,
  quantity: item.quantity,
  strictness: item.strictness,
  finish: item.finish,
  language: item.language,
  minCondition: item.minCondition,
  priority: item.priority,
  forGifts: item.forGifts,
  forTrade: item.forTrade,
  source: item.source,
});

/** The wishes of some rows. */
export const keysOf = (rows: readonly { readonly wishKey: string }[]) =>
  new Set(rows.map(({ wishKey }) => wishKey));

/**
 * Holds the player's places until the transaction ends. Not as strong as a deletion's lock: the rows
 * that only refer to the account are still written meanwhile.
 */
export async function holdPlaces(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.$executeRaw`
    SELECT 1 FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
}

/** A free place right after `anchor`, the items behind it moved one further. */
export async function placeAfter(
  tx: Prisma.TransactionClient,
  userId: string,
  { position }: { readonly position: number }
): Promise<number> {
  await tx.wantedItem.updateMany({
    where: { userId, position: { gt: position } },
    data: { position: { increment: 1 } },
  });
  return position + 1;
}

/** A free place before every other. */
export async function firstPlace(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<number> {
  const { _min } = await tx.wantedItem.aggregate({
    where: { userId },
    _min: { position: true },
  });
  return (_min.position ?? 0) - 1;
}
