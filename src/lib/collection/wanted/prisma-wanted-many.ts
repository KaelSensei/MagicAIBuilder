/**
 * The writes of many wanted items at once: a pasted list, and a list that follows the plan (I-56
 * slices 1 and 2).
 *
 * Collection context, infrastructure: part of `prisma-wanted-item-store.ts`. Each is one transaction
 * under the lock on the list's order, so all of it is stored or none.
 *
 * @module collection/wanted/prisma-wanted-many
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  columnsOf,
  firstPlace,
  holdPlaces,
  keysOf,
} from "./prisma-wanted-rows";
import type {
  ItemVersion,
  ListRewrite,
  NewWantedItem,
} from "./wanted-item-store";

/** Rolls a rewrite back: one of its items is not as it was read. */
class StaleRewrite extends Error {}

/**
 * Adds items before all the others. The database skips the wishes held, one stored by an edit at
 * this very moment included.
 */
export async function addAllIn(
  tx: Prisma.TransactionClient,
  userId: string,
  items: readonly NewWantedItem[]
): Promise<ReadonlySet<string>> {
  await holdPlaces(tx, userId);
  const last = await firstPlace(tx, userId);
  const added = await tx.wantedItem.createManyAndReturn({
    data: items.map((item, nth) => ({
      ...columnsOf(item),
      userId,
      position: last - (items.length - 1) + nth,
    })),
    skipDuplicates: true,
    select: { wishKey: true },
  });
  return keysOf(added);
}

/** Makes all the writes of `rewrite`, or none: see the port. */
export async function rewriteList(
  client: PrismaClient,
  userId: string,
  rewrite: ListRewrite
): Promise<"written" | "stale"> {
  try {
    await client.$transaction((tx) => rewriteIn(tx, userId, rewrite));
    return "written";
  } catch (error) {
    if (error instanceof StaleRewrite) return "stale";
    throw error;
  }
}

/** The rows among the player's that are still as they were read. */
const asRead = (userId: string, items: readonly ItemVersion[]) => ({
  userId,
  OR: items.map(({ id, version }) => ({ id, version })),
});

/** An item changed by another request leaves a write short of a row, which undoes them all. */
function expectAll(count: number, items: readonly unknown[]): void {
  if (count !== items.length) throw new StaleRewrite();
}

async function rewriteIn(
  tx: Prisma.TransactionClient,
  userId: string,
  { add, recount, remove }: ListRewrite
): Promise<void> {
  await holdPlaces(tx, userId);
  // One statement for each number of copies, 99 at most, rather than one for each item.
  for (const [quantity, items] of Map.groupBy(recount, (to) => to.quantity)) {
    const { count } = await tx.wantedItem.updateMany({
      where: asRead(userId, items),
      data: { quantity, version: { increment: 1 } },
    });
    expectAll(count, items);
  }
  if (remove.length > 0) {
    const { count } = await tx.wantedItem.deleteMany({
      where: asRead(userId, remove),
    });
    expectAll(count, remove);
  }
  if (add.length > 0) {
    expectAll((await addAllIn(tx, userId, add)).size, add);
  }
}
