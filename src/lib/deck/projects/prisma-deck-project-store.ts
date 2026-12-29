/**
 * Deck projects in PostgreSQL: the `DeckProject` and `ProjectSlot` rows (I-113 slice 2).
 *
 * Deck building context, Prisma adapter of `deck-project-store.ts`. Every query names the owner. A
 * creation waits for the player's other creations, so that two at once do not pass the maximum; a
 * decision holds its project's row, so that two tabs take turns.
 *
 * Not responsible for a missing table: before the migration every call rejects, and
 * `project-route-kit.ts` says so.
 *
 * @module deck/projects/prisma-deck-project-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { isForeignKeyViolation } from "@/lib/db/prisma-errors";
import {
  MAX_PROJECTS,
  type SlotAddress,
  type SlotChange,
} from "./deck-project";
import {
  DECK_PROJECT_ROW,
  deckProjectsOf,
  PROJECT_SLOT_ROW,
} from "./deck-project-row";
import type { DeckProjectStore } from "./deck-project-store";

const PROJECT = {
  ...DECK_PROJECT_ROW,
  slots: { select: PROJECT_SLOT_ROW },
} as const satisfies Prisma.DeckProjectSelect;

/** The columns one change writes; the slot's others stay. */
function columnsOf(change: SlotChange) {
  switch (change.kind) {
    case "pin":
      return { pinnedDeckId: change.deckId };
    case "plan":
      return {
        plannedOracleId: change.plan?.commanderOracleId ?? null,
        plannedCardName: change.plan?.commanderName ?? null,
        planNote: change.plan?.note ?? null,
      };
    case "skip":
      return { skipped: change.skipped };
    default: {
      const unhandled: never = change;
      return unhandled;
    }
  }
}

/** @param client - the application's Prisma client, or a test's */
export function prismaDeckProjectStore(client: PrismaClient): DeckProjectStore {
  return {
    async list(userId) {
      const rows = await client.deckProject.findMany({
        where: { userId },
        select: PROJECT,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });
      return rows.flatMap((row) => deckProjectsOf(row, row.slots));
    },

    async find(userId, id) {
      const row = await client.deckProject.findFirst({
        where: { id, userId },
        select: PROJECT,
      });
      return (row && deckProjectsOf(row, row.slots)[0]) ?? null;
    },

    create: (userId, { name, template }) =>
      client.$transaction(async (tx) => {
        // Not as strong as a deletion's lock: rows that only refer to the account are still written.
        await tx.$executeRaw`
          SELECT 1 FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
        const kept = await tx.deckProject.count({ where: { userId } });
        if (kept >= MAX_PROJECTS) return null;
        const { id } = await tx.deckProject.create({
          data: { userId, name, template },
          select: { id: true },
        });
        return id;
      }),

    async rename(userId, id, name) {
      const { count } = await client.deckProject.updateMany({
        where: { id, userId },
        data: { name },
      });
      return count > 0;
    },

    async remove(userId, id) {
      await client.deckProject.deleteMany({ where: { id, userId } });
    },

    async decide(userId, slot, change) {
      try {
        return await client.$transaction((tx) =>
          decideIn(tx, { userId, ...slot }, change)
        );
      } catch (error) {
        // The project is held, so the row that is gone is the deck's.
        if (isForeignKeyViolation(error)) return "deckGone";
        throw error;
      }
    },
  };
}

async function decideIn(
  tx: Prisma.TransactionClient,
  slot: SlotAddress & { readonly userId: string },
  change: SlotChange
): Promise<"decided" | "notFound"> {
  const { userId, projectId, key } = slot;
  // Holds the row until the transaction ends.
  const held = await tx.deckProject.updateMany({
    where: { id: projectId, userId },
    data: { updatedAt: new Date() },
  });
  if (held.count === 0) return "notFound";
  if (change.kind === "pin" && change.deckId !== null) {
    await tx.projectSlot.updateMany({
      where: { projectId, pinnedDeckId: change.deckId },
      data: { pinnedDeckId: null },
    });
  }
  const columns = columnsOf(change);
  await tx.projectSlot.upsert({
    where: { projectId_key: { projectId, key } },
    create: { projectId, key, ...columns },
    update: columns,
  });
  // A slot without a decision has no row.
  await tx.projectSlot.deleteMany({
    where: {
      projectId,
      pinnedDeckId: null,
      plannedOracleId: null,
      skipped: false,
    },
  });
  return "decided";
}
