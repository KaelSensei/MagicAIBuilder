/**
 * Reviewed change sets in PostgreSQL: the `DeckChangeSetApply` rows, and the snapshot and card rows
 * they are written with.
 *
 * Deck building, Prisma adapter of `change-set-store.ts`. The version check, the card writes and
 * their row lock are the deck repository's own steps (`versionedWrite`), so a change set waits its
 * turn behind any other card write and a throw at any step rolls everything back.
 *
 * @module deck/change-set/prisma-change-set-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { forEachSequential } from "@/lib/async/sequential";
import { toJsonPayload } from "@/lib/db/json-payload";
import {
  addRows,
  missingRowIsStale,
  removeRows,
  reprintRows,
  resizeRows,
  versionedWrite,
} from "@/lib/deck/deck-repository";
import type { DeckWriteResult } from "@/lib/deck/deck-repository-port";
import { snapshotContent } from "@/lib/deck/deck-version";
import { DECK_COLUMNS } from "@/lib/deck/player-stats-read";
import {
  CHANGE_SET_KINDS,
  linesOfEdit,
  readChangeSet,
  type ChangeSetKind,
} from "./change-set";
import type {
  AppliedChangeSet,
  ApplyCommand,
  ChangeSetStore,
} from "./change-set-store";

const WITH_SNAPSHOT = {
  beforeSnapshot: { select: { id: true, name: true } },
} as const satisfies Prisma.DeckChangeSetApplyInclude;

type StoredChangeSet = Prisma.DeckChangeSetApplyGetPayload<{
  include: typeof WITH_SNAPSHOT;
}>;

/** @param client - the application's Prisma client */
export function prismaChangeSetStore(client: PrismaClient): ChangeSetStore {
  return {
    readDeck: (deckId) =>
      client.deck.findUnique({
        where: { id: deckId },
        // Prisma reads the deck, then its rows: a write in between leaves the version behind the
        // rows, and the write that names it is refused. `cards: true` is every column, so a new one
        // is never lost.
        select: { ...DECK_COLUMNS, version: true, cards: true },
      }),

    apply: async (command) => {
      const target = {
        deckId: command.deckId,
        expectedVersion: command.reviewedVersion,
      };
      const written = await versionedWrite(client, target, (tx) =>
        applyIn(tx, command)
      ).catch(missingRowIsStale);
      return written.kind === "saved"
        ? { kind: "applied", changeSet: changeSetOf(written.value) }
        : written;
    },

    find: async (deckId, id) =>
      changeSetOrNull(
        await client.deckChangeSetApply.findFirst({
          where: { id, deckId },
          include: WITH_SNAPSHOT,
        })
      ),

    findByReviewedVersion: async (deckId, reviewedVersion) =>
      changeSetOrNull(
        await client.deckChangeSetApply.findUnique({
          where: { deckId_reviewedVersion: { deckId, reviewedVersion } },
          include: WITH_SNAPSHOT,
        })
      ),

    newestApplied: async (deckId) =>
      changeSetOrNull(
        await client.deckChangeSetApply.findFirst({
          where: { deckId, revertedAt: null },
          orderBy: { reviewedVersion: "desc" },
          include: WITH_SNAPSHOT,
        })
      ),

    revert: async ({ deckId, changeSetId, expectedVersion, plan }) => {
      const written: DeckWriteResult<void> = await versionedWrite(
        client,
        { deckId, expectedVersion },
        async (tx) => {
          // Throws when it is reverted already.
          await tx.deckChangeSetApply.update({
            where: { id: changeSetId, deckId, revertedAt: null },
            data: { revertedAt: new Date() },
          });
          await removeRows(tx, deckId, plan.removeCardIds);
          await resizeRows(tx, deckId, plan.quantityChanges);
          await reprintRows(tx, deckId, plan.printingChanges);
          await forEachSequential(plan.returningRows, (row) =>
            tx.deckCard.create({ data: row })
          );
        }
      ).catch(missingRowIsStale);
      return written.kind === "saved"
        ? { kind: "reverted", version: written.version }
        : written;
    },
  };
}

/** The snapshot first, then the rows and the record, in the transaction that claimed the version. */
async function applyIn(
  tx: Prisma.TransactionClient,
  { deckId, kind, reviewedVersion, inputsHash, ...command }: ApplyCommand
): Promise<StoredChangeSet> {
  const { edit, ruleVersion, snapshotName } = command;
  const deck = await tx.deck.findUniqueOrThrow({
    where: { id: deckId },
    select: { commanderId: true, cards: true },
  });
  const { id: beforeSnapshotId } = await tx.deckSnapshot.create({
    data: { deckId, name: snapshotName, ...snapshotContent(deck) },
    select: { id: true },
  });
  await removeRows(tx, deckId, edit.removeCardIds);
  await resizeRows(tx, deckId, edit.quantityChanges);
  await reprintRows(tx, deckId, edit.printingChanges ?? []);
  const added = await addRows(tx, deckId, edit.addCards);
  const lines = linesOfEdit(edit, { before: deck.cards, added });
  return tx.deckChangeSetApply.create({
    data: {
      deckId,
      kind,
      reviewedVersion,
      // The claim moved the version by exactly one.
      appliedVersion: reviewedVersion + 1,
      beforeSnapshotId,
      changeSet: toJsonPayload({ ruleVersion, lines }),
      inputsHash,
    },
    include: WITH_SNAPSHOT,
  });
}

const changeSetOrNull = (row: StoredChangeSet | null) =>
  row === null ? null : changeSetOf(row);

function changeSetOf(row: StoredChangeSet): AppliedChangeSet {
  const { changeSet, kind, beforeSnapshotId: _, ...columns } = row;
  return { ...columns, ...readChangeSet(changeSet), kind: kindOf(kind) };
}

/** @throws when the column holds a kind this build does not know */
function kindOf(stored: string): ChangeSetKind {
  const kind = CHANGE_SET_KINDS.find((known) => known === stored);
  if (kind === undefined) throw new Error("Unknown kind of change set");
  return kind;
}
