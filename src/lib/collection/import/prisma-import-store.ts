/**
 * The PostgreSQL adapter of the import store port.
 *
 * Collection context, infrastructure. The transaction runs at `RepeatableRead`:
 * PostgreSQL then refuses to update a row that another transaction changed since
 * the first read, instead of writing over it
 * (https://www.postgresql.org/docs/16/transaction-iso.html#XACT-REPEATABLE-READ,
 * read 2026-12-23). A card inserted meanwhile fails on the unique index
 * `(scryfallId, foil, userId)`. Both come out as `CollectionChangedError`.
 *
 * Every statement filters on, or writes, the player's own id.
 *
 * @module collection/import/prisma-import-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { forEachSequential } from "@/lib/async/sequential";
import { isUniqueViolation, isWriteConflict } from "@/lib/db/prisma-errors";
import { prisma } from "@/lib/db/prisma";
import type { CountChange } from "./import-changes";
import {
  CollectionChangedError,
  type CollectionImportStore,
  type CollectionRows,
} from "./import-store";

/**
 * How many rows one statement carries. PostgreSQL takes 65,535 parameters at
 * most (https://www.postgresql.org/docs/16/limits.html, read 2026-12-23) and a
 * new row has nine.
 */
const ROWS_PER_STATEMENT = 1_000;

/** Long enough for 20,000 new rows; Prisma's own limit is 5 seconds. */
const TRANSACTION_TIMEOUT_MS = 45_000;

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to write through: the app's, or a test's
 */
export function prismaImportStore(
  client: Pick<PrismaClient, "$transaction">
): CollectionImportStore {
  return {
    atomically: async (userId, work) => {
      try {
        return await client.$transaction((tx) => work(rowsOf(tx, userId)), {
          isolationLevel: "RepeatableRead",
          timeout: TRANSACTION_TIMEOUT_MS,
        });
      } catch (error) {
        if (isUniqueViolation(error) || isWriteConflict(error)) {
          throw new CollectionChangedError({ cause: error });
        }
        throw error;
      }
    },
  };
}

/** The store `POST /api/collection/import` writes through. */
export const collectionImportStore = prismaImportStore(prisma);

function rowsOf(
  { collectionCard }: Pick<Prisma.TransactionClient, "collectionCard">,
  userId: string
): CollectionRows {
  return {
    read: () =>
      collectionCard.findMany({
        where: { userId },
        select: { scryfallId: true, foil: true, quantity: true },
      }),
    create: (cards) =>
      forEachSequential(chunksOf(cards), (chunk) =>
        collectionCard.createMany({
          data: chunk.map((card) => ({ ...card, userId })),
        })
      ),
    setCounts: (changes) =>
      forEachSequential(sameCounts(changes), async ({ foil, to, ids }) => {
        const { count } = await collectionCard.updateMany({
          where: { userId, foil, scryfallId: { in: [...ids] } },
          data: { quantity: to },
        });
        if (count !== ids.length) throw new CollectionChangedError();
      }),
    remove: (cards) =>
      forEachSequential(chunksOf(cards), async (chunk) => {
        const { count } = await collectionCard.deleteMany({
          where: {
            userId,
            OR: chunk.map(({ scryfallId, foil }) => ({ scryfallId, foil })),
          },
        });
        if (count !== chunk.length) throw new CollectionChangedError();
      }),
  };
}

/** Rows that one statement can set together. */
interface SameCount {
  readonly foil: boolean;
  readonly to: number;
  readonly ids: readonly string[];
}

/** Groups changes by finish and new count: a collection has few different counts, so few statements. */
function sameCounts(changes: readonly CountChange[]): readonly SameCount[] {
  const groups = new Map<string, CountChange[]>();
  for (const change of changes) {
    const key = `${change.foil}:${change.to}`;
    const group = groups.get(key);
    if (group) group.push(change);
    else groups.set(key, [change]);
  }
  return [...groups.values()].flatMap((group) =>
    chunksOf(group).flatMap((chunk) => {
      const [first] = chunk;
      if (!first) return [];
      const ids = chunk.map(({ scryfallId }) => scryfallId);
      return [{ foil: first.foil, to: first.to, ids }];
    })
  );
}

function chunksOf<T>(items: readonly T[]): readonly (readonly T[])[] {
  return Array.from(
    { length: Math.ceil(items.length / ROWS_PER_STATEMENT) },
    (_, index) =>
      items.slice(index * ROWS_PER_STATEMENT, (index + 1) * ROWS_PER_STATEMENT)
  );
}
