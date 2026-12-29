/**
 * The snapshot ports on PostgreSQL: the `DeckSnapshot` and `DeckCard` rows
 * behind `SnapshotStore` and `DeckVersionStore` (`snapshot-store-port.ts`).
 *
 * Each method is the Prisma call the snapshot and playtest-session routes made
 * before DB-01, with the same `where`, `orderBy`, `take`, `select` and
 * `include`, so the routes' Prisma stubs answer it unchanged. Restore deletes
 * and re-creates the card rows, writes the deck's commander and companion
 * fields and moves the deck to its next version (`deckVersionStep`) in one
 * interactive transaction, so a tab that read the deck before the restore is
 * refused on its next card write. Given an expected version, that transaction
 * starts by checking it. Both pass the
 * contract suite in `testing/snapshot-store-contract.ts`, run by
 * `prisma-snapshot-store.test.ts`.
 *
 * @module deck/prisma-snapshot-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";

import { syncDeckSearchRows } from "@/lib/community/deck-search/prisma-public-deck-search-store";
import { toJsonPayload } from "@/lib/db/json-payload";
import { deckVersionStep } from "@/lib/deck/deck-repository";
import {
  playedBuildsOf,
  versionsOfBuild,
  type PlayedBuilds,
} from "@/lib/deck/prisma-played-builds";
import { restoredDeckFields } from "@/lib/deck/snapshot-restore";
import type {
  DeckVersionStore,
  NewSnapshot,
  SnapshotStore,
} from "@/lib/deck/snapshot-store-port";

/**
 * The columns the history list reads. The card list comes too: the history
 * counts each snapshot's cards from it (`snapshotCardCopies`), because a
 * snapshot saved before copies were counted stored its row count.
 */
const SUMMARY_SELECT = {
  id: true,
  name: true,
  commander: true,
  cardCount: true,
  cardList: true,
  createdAt: true,
} as const;

/**
 * @param snapshot - The snapshot to store.
 * @returns The `data` of `deckSnapshot.create`.
 */
function snapshotData(
  snapshot: NewSnapshot
): Prisma.DeckSnapshotUncheckedCreateInput {
  return {
    deckId: snapshot.deckId,
    name: snapshot.name,
    cardList: snapshot.cardList,
    commander: snapshot.commander,
    cardCount: snapshot.cardCount,
  };
}

/**
 * Whether the deck still has the version its reader saw; true when the reader
 * named none. It writes the row, so PostgreSQL keeps it locked until the
 * transaction ends and no card write can land between the check and the
 * restore (`claimNextVersion` in `deck-repository.ts` explains the lock).
 */
async function hasVersion(
  tx: Prisma.TransactionClient,
  deckId: string,
  expectedVersion: number | undefined
): Promise<boolean> {
  if (expectedVersion === undefined) return true;
  const current = await tx.deck.updateMany({
    where: { id: deckId, version: expectedVersion },
    data: { updatedAt: new Date() },
  });
  return current.count > 0;
}

/**
 * The snapshot store of the snapshot routes.
 *
 * @param client - The Prisma client; the server passes the shared one.
 * @returns The store.
 */
export function prismaSnapshotStore(client: PrismaClient): SnapshotStore {
  return {
    listSummaries: (deckId) =>
      client.deckSnapshot.findMany({
        where: { deckId },
        orderBy: { createdAt: "desc" },
        select: SUMMARY_SELECT,
      }),

    findDeckWithCards: (deckId) =>
      client.deck.findUnique({
        where: { id: deckId },
        include: { cards: true },
      }),

    create: (snapshot) =>
      client.deckSnapshot.create({ data: snapshotData(snapshot) }),

    findInDeck: (deckId, snapshotId) =>
      client.deckSnapshot.findFirst({ where: { id: snapshotId, deckId } }),

    async remove(snapshotId) {
      await client.deckSnapshot.delete({ where: { id: snapshotId } });
    },

    async empty(snapshotId, kept) {
      await client.deckSnapshot.update({
        where: { id: snapshotId },
        data: { cardList: toJsonPayload(kept), commander: null, cardCount: 0 },
      });
    },

    restoreDeck: (deckId, restored, expectedVersion) =>
      client.$transaction(async (tx) => {
        if (!(await hasVersion(tx, deckId, expectedVersion))) return "stale";
        await tx.deckCard.deleteMany({ where: { deckId } });
        if (restored.cards.length > 0) {
          await tx.deckCard.createMany({ data: [...restored.cards] });
        }
        await tx.deck.update({
          where: { id: deckId },
          data: { ...restoredDeckFields(restored), ...deckVersionStep() },
        });
        await syncDeckSearchRows(tx, [deckId]);
        return "restored";
      }),
  };
}

/** Keeps the versions of one list of the deck: that build's, or the main build's. */
function versionsOf(
  played: PlayedBuilds,
  buildId: string | undefined
): Prisma.DeckSnapshotWhereInput {
  if (buildId !== undefined) {
    return { id: { in: versionsOfBuild(played, buildId) } };
  }
  return played.size === 0 ? {} : { id: { notIn: [...played.keys()] } };
}

/**
 * The version store a recorded playtest uses, bound to its transaction.
 *
 * @param tx - The recording transaction, so the snapshot and the run are
 *   stored together or not at all.
 * @returns The store.
 */
export function prismaDeckVersionStore(
  tx: Prisma.TransactionClient
): DeckVersionStore {
  return {
    listCards: (deckId) => tx.deckCard.findMany({ where: { deckId } }),

    async listRecentSnapshots(deckId, limit, buildId) {
      const played = await playedBuildsOf(tx, deckId);
      return tx.deckSnapshot.findMany({
        where: { deckId, ...versionsOf(played, buildId) },
        orderBy: { createdAt: "desc" },
        take: limit,
        select: { id: true, cardList: true },
      });
    },

    async createSnapshot(snapshot) {
      const created = await tx.deckSnapshot.create({
        data: snapshotData(snapshot),
        select: { id: true },
      });
      return created.id;
    },
  };
}
