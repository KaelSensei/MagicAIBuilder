/**
 * Wanted items in PostgreSQL: the `WantedItem` rows (I-56 slice 1).
 *
 * Collection context, Prisma adapter of `wanted-item-store.ts`. Every query names the owner, so a
 * row of somebody else is never read, nor written. Places are given under a lock on the owner's
 * account: two tabs that add or move at once take turns, and no two items share a place. The unique
 * index on the wish settles what the lock does not see, a change made at the same moment.
 *
 * Not responsible for a missing table or column: before its migrations every call rejects, and
 * `wanted-route-kit.ts` says so.
 *
 * @module collection/wanted/prisma-wanted-item-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import { WANTED_ITEM_ROW, wantedItemOf } from "./wanted-item-row";
import type { NewWantedItem, WantedItemStore } from "./wanted-item-store";
import { wishKeyOf } from "./wish-key";

const ITEM = {
  id: true,
  ...WANTED_ITEM_ROW,
} as const satisfies Prisma.WantedItemSelect;

/** The columns a wish writes, by name: a caller's item may carry its id and its place too. */
const columnsOf = (item: NewWantedItem) => ({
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

const keysOf = (rows: readonly { readonly wishKey: string }[]) =>
  new Set(rows.map(({ wishKey }) => wishKey));

/** Every item of a list, in the owner's order. */
async function allOf(client: PrismaClient, userId: string) {
  const rows = await client.wantedItem.findMany({
    where: { userId },
    select: ITEM,
    orderBy: { position: "asc" },
  });
  return rows.map(wantedItemOf);
}

/** @param client - the application's Prisma client, or a test's */
export function prismaWantedItemStore(client: PrismaClient): WantedItemStore {
  /** The item that says the wish already, if any. */
  async function listed(userId: string, item: NewWantedItem) {
    const row = await client.wantedItem.findUnique({
      where: { userId_wishKey: { userId, wishKey: wishKeyOf(item) } },
      select: ITEM,
    });
    return row && ({ kind: "listed", item: wantedItemOf(row) } as const);
  }

  return {
    async page(userId, { after, limit }) {
      const [rows, total] = await Promise.all([
        client.wantedItem.findMany({
          where: { userId, ...(after !== null && { position: { gt: after } }) },
          select: ITEM,
          orderBy: { position: "asc" },
          take: limit + 1,
        }),
        client.wantedItem.count({ where: { userId } }),
      ]);
      return {
        items: rows.slice(0, limit).map(wantedItemOf),
        total,
        hasMore: rows.length > limit,
      };
    },

    async find(userId, id) {
      const row = await client.wantedItem.findFirst({
        where: { id, userId },
        select: { ...ITEM, version: true },
      });
      return row && { item: wantedItemOf(row), version: row.version };
    },

    async add(userId, item, after) {
      const same = await listed(userId, item);
      if (same) return same;
      try {
        const row = await client.$transaction((tx) =>
          addIn(tx, userId, { item, after })
        );
        return { kind: "added", item: wantedItemOf(row) };
      } catch (error) {
        // Another request stored the same wish first.
        const winner = isUniqueViolation(error)
          ? await listed(userId, item)
          : null;
        if (winner) return winner;
        throw error;
      }
    },

    all: (userId) => allOf(client, userId),

    heldAmong: async (userId, wishKeys) =>
      keysOf(
        await client.wantedItem.findMany({
          where: { userId, wishKey: { in: [...wishKeys] } },
          select: { wishKey: true },
        })
      ),

    addAll: (userId, items) =>
      client.$transaction((tx) => addAllIn(tx, userId, items)),

    async change(userId, { id, version }, next) {
      try {
        const { count } = await client.wantedItem.updateMany({
          where: { id, userId, version },
          data: { ...columnsOf(next), version: { increment: 1 } },
        });
        return count === 0 ? "stale" : "changed";
      } catch (error) {
        if (isUniqueViolation(error)) return "sameWish";
        throw error;
      }
    },

    place: (userId, id, after) =>
      client.$transaction((tx) => placeIn(tx, userId, { id, after })),

    async remove(userId, id) {
      await client.wantedItem.deleteMany({ where: { id, userId } });
    },
  };
}

/**
 * Holds the player's places until the transaction ends. Not as strong as a deletion's lock: the rows
 * that only refer to the account are still written meanwhile.
 */
async function holdPlaces(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.$executeRaw`
    SELECT 1 FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
}

const placeOf = (tx: Prisma.TransactionClient, userId: string, id: string) =>
  tx.wantedItem.findFirst({
    where: { id, userId },
    select: { position: true },
  });

/** A free place right after `anchor`, the items behind it moved one further. */
async function placeAfter(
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
async function firstPlace(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<number> {
  const { _min } = await tx.wantedItem.aggregate({
    where: { userId },
    _min: { position: true },
  });
  return (_min.position ?? 0) - 1;
}

async function addIn(
  tx: Prisma.TransactionClient,
  userId: string,
  {
    item,
    after,
  }: { readonly item: NewWantedItem; readonly after: string | null }
) {
  await holdPlaces(tx, userId);
  const anchor = after === null ? null : await placeOf(tx, userId, after);
  const position = anchor
    ? await placeAfter(tx, userId, anchor)
    : await firstPlace(tx, userId);
  return tx.wantedItem.create({
    data: { ...columnsOf(item), userId, position },
    select: ITEM,
  });
}

/** The database skips the wishes held, one stored by an edit at this very moment included. */
async function addAllIn(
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

async function placeIn(
  tx: Prisma.TransactionClient,
  userId: string,
  { id, after }: { readonly id: string; readonly after: string | null }
): Promise<boolean> {
  await holdPlaces(tx, userId);
  if (!(await placeOf(tx, userId, id))) return false;
  const anchor = after === null ? null : await placeOf(tx, userId, after);
  if (after !== null && !anchor) return false;
  const position = anchor
    ? await placeAfter(tx, userId, anchor)
    : await firstPlace(tx, userId);
  const { count } = await tx.wantedItem.updateMany({
    where: { id, userId },
    data: { position },
  });
  return count > 0;
}
