/**
 * Builds in PostgreSQL: the `DeckBuild` and `DeckBuildChange` rows.
 *
 * Deck building, Prisma adapter of `deck-build-store.ts`, and the only module but the account
 * export that reads these tables (`build-privacy.test.ts` holds it to that).
 *
 * @module deck/builds/prisma-deck-build-store
 */
import "server-only";
import { Prisma, type PrismaClient } from "@prisma/client";
import { toJsonPayload } from "@/lib/db/json-payload";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import { prismaDeckVersionStore } from "@/lib/deck/prisma-snapshot-store";
import { MAX_BUILDS_PER_DECK } from "./build-limits";
import { buildCardOf, type BuildChangeWithCard } from "./build-rows";
import { buildSlug } from "./build-slug";
import type {
  BuildCardsEdit,
  BuildSummary,
  DeckBuildStore,
  DeckWithBuilds,
  MainReviewed,
  NewBuild,
  PlayerBuild,
  PlayerDeck,
} from "./deck-build-store";
import { mainFingerprint } from "./main-fingerprint";
import { versionOfMain } from "./reviewed-main";
import { changeColumns, storedChangeOf } from "./stored-change";

const MAIN = {
  name: true,
  format: true,
  targetBracket: true,
  manualBracket: true,
  cards: true,
} as const satisfies Prisma.DeckSelect;

const SUMMARY = {
  id: true,
  slug: true,
  name: true,
  description: true,
  position: true,
  targetBracket: true,
  manualBracket: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { changes: true } },
} as const satisfies Prisma.DeckBuildSelect;

type SummaryRow = Prisma.DeckBuildGetPayload<{ select: typeof SUMMARY }>;

const summaryOf = ({ _count, ...columns }: SummaryRow): BuildSummary => ({
  ...columns,
  changeCount: _count.changes,
});

const owned = ({ deckId, userId }: PlayerDeck) => ({ id: deckId, userId });

/** @param client - the application's Prisma client */
export function prismaDeckBuildStore(client: PrismaClient): DeckBuildStore {
  return {
    readMain: (deck) =>
      client.deck.findFirst({ where: owned(deck), select: MAIN }),

    readSnapshot: (deck, snapshotId) =>
      client.deckSnapshot.findFirst({
        where: { id: snapshotId, deck: owned(deck) },
        select: { cardList: true },
      }),

    find: async ({ buildId, ...deck }) => {
      const row = await client.deckBuild.findFirst({
        where: { id: buildId, deck: owned(deck) },
        select: {
          ...SUMMARY,
          reviewedSnapshotId: true,
          deck: { select: MAIN },
          changes: { orderBy: { position: "asc" } },
        },
      });
      if (row === null) return null;
      const { deck: main, changes, reviewedSnapshotId, ...summary } = row;
      return {
        main,
        summary: summaryOf(summary),
        changes: changes.map(storedChangeOf),
        reviewedSnapshotId,
      };
    },

    decksWithBuilds: async (userId, deckIds) => {
      const rows = await client.deckBuild.findMany({
        where: { deck: { userId, id: { in: [...deckIds] } } },
        select: { deckId: true },
        distinct: ["deckId"],
      });
      return rows.map(({ deckId }) => deckId);
    },

    readWhole: (userId, deckIds) => readWhole(client, userId, deckIds),

    create: (deck, build) =>
      client.$transaction((tx) => createIn(tx, deck, build)),

    edit: async ({ buildId, ...deck }, details) => {
      try {
        const { count } = await client.deckBuild.updateMany({
          where: { id: buildId, deck: owned(deck) },
          data: details,
        });
        return count === 0 ? "not-found" : "edited";
      } catch (error) {
        if (isUniqueViolation(error)) return "name-taken";
        throw error;
      }
    },

    editCards: async (build, edit) =>
      (await isOwned(client, build))
        ? client.$transaction((tx) => editCardsIn(tx, build, edit))
        : { kind: "not-found" },

    markReviewed: async (build, reviewed) =>
      (await isOwned(client, build))
        ? client.$transaction((tx) => markReviewedIn(tx, build, reviewed))
        : { kind: "not-found" },

    remove: async ({ buildId, ...deck }) => {
      const { count } = await client.deckBuild.deleteMany({
        where: { id: buildId, deck: owned(deck) },
      });
      return count === 0 ? "not-found" : "removed";
    },
  };
}

/** Asked first, so that another player's request opens no transaction and locks nothing. */
async function isOwned(
  client: PrismaClient,
  { buildId: id, ...deck }: PlayerBuild
): Promise<boolean> {
  const where = { id, deck: owned(deck) };
  return (await client.deckBuild.count({ where })) > 0;
}

/**
 * Holds the deck until the transaction ends, so that two writes of its builds go one after the
 * other, and no card write lands between the fingerprint and the build: every card write updates
 * its deck, which this lock makes wait
 * (https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS, read 2026-12-27).
 *
 * @returns false when the player has no such deck
 */
async function holdDeck(
  tx: Prisma.TransactionClient,
  { deckId, userId }: PlayerDeck
): Promise<boolean> {
  const held = await tx.$executeRaw`
    SELECT 1 FROM "Deck"
    WHERE "id" = ${deckId} AND "userId" = ${userId}
    FOR NO KEY UPDATE`;
  return held > 0;
}

async function createIn(
  tx: Prisma.TransactionClient,
  deck: PlayerDeck,
  { details, changes, mainFingerprint: expected }: NewBuild
): ReturnType<DeckBuildStore["create"]> {
  const { deckId } = deck;
  if (!(await holdDeck(tx, deck))) return { kind: "not-found" };

  const cards = await tx.deckCard.findMany({ where: { deckId } });
  if (mainFingerprint(cards) !== expected) return { kind: "stale" };

  const others = await tx.deckBuild.findMany({
    where: { deckId },
    select: { slug: true, name: true, position: true },
  });
  if (others.length >= MAX_BUILDS_PER_DECK) return { kind: "too-many-builds" };
  if (others.some(({ name }) => name === details.name)) {
    return { kind: "name-taken" };
  }
  const row = await tx.deckBuild.create({
    data: {
      ...details,
      deckId,
      slug: buildSlug(
        details.name,
        others.map(({ slug }) => slug)
      ),
      position: Math.max(-1, ...others.map(({ position }) => position)) + 1,
      changes: {
        createMany: { data: rowsOf(changes) },
      },
    },
    select: SUMMARY,
  });
  return { kind: "created", summary: summaryOf(row) };
}

/** The build as stored, its deck held, for a write made against the main build of that fingerprint. */
async function heldBuild(
  tx: Prisma.TransactionClient,
  build: PlayerBuild,
  expected: string
) {
  if (!(await holdDeck(tx, build))) return { kind: "not-found" } as const;
  const { buildId: id, deckId } = build;
  const row = await tx.deckBuild.findFirst({
    where: { id, deckId },
    select: {
      deck: { select: MAIN },
      changes: { orderBy: { position: "asc" } },
    },
  });
  if (row === null) return { kind: "not-found" } as const;
  const { cards, format } = row.deck;
  if (mainFingerprint(cards) !== expected) return { kind: "stale" } as const;
  const main = cards.map(buildCardOf);
  const changes = row.changes.map(storedChangeOf);
  return { kind: "held", cards, stored: { format, main, changes } } as const;
}

/** Replaces every change of the build: at most 150 small rows, in the transaction that read them. */
async function editCardsIn(
  tx: Prisma.TransactionClient,
  build: PlayerBuild,
  { mainFingerprint: expected, edit }: BuildCardsEdit
): ReturnType<DeckBuildStore["editCards"]> {
  const held = await heldBuild(tx, build, expected);
  if (held.kind !== "held") return held;

  const edited = edit(held.stored);
  if (edited.kind === "refused") return edited;
  await tx.deckBuild.update({
    where: { id: build.buildId },
    data: {
      updatedAt: new Date(),
      changes: {
        deleteMany: {},
        createMany: { data: rowsOf(edited.changes) },
      },
    },
  });
  return edited;
}

/** The version is saved and named by the build in one transaction, so none is left without it. */
async function markReviewedIn(
  tx: Prisma.TransactionClient,
  build: PlayerBuild,
  { mainFingerprint: expected, refusal, snapshotName: name }: MainReviewed
): ReturnType<DeckBuildStore["markReviewed"]> {
  const held = await heldBuild(tx, build, expected);
  if (held.kind !== "held") return held;
  const refused = refusal(held.stored);
  if (refused) return { kind: "refused", ...refused };

  const { buildId: id, deckId } = build;
  const snapshotId = await versionOfMain(prismaDeckVersionStore(tx), {
    deckId,
    cards: held.cards,
    name,
  });
  await tx.deckBuild.update({
    where: { id },
    data: { reviewedSnapshotId: snapshotId },
  });
  return { kind: "reviewed", snapshotId };
}

const rowsOf = (changes: readonly BuildChangeWithCard[]) =>
  changes.map((change, position) => {
    const columns = changeColumns(change, position);
    return {
      ...columns,
      expected: jsonOrNull(columns.expected),
      value: jsonOrNull(columns.value),
    };
  });

/** An empty column, not the JSON word `null`. */
const jsonOrNull = (value: unknown) =>
  value === null ? Prisma.DbNull : toJsonPayload(value);

async function readWhole(
  client: PrismaClient,
  userId: string,
  deckIds: readonly string[]
): Promise<readonly DeckWithBuilds[]> {
  const rows = await client.deck.findMany({
    where: { userId, id: { in: [...deckIds] } },
    select: {
      id: true,
      ...MAIN,
      builds: {
        select: { ...SUMMARY, changes: { orderBy: { position: "asc" } } },
        orderBy: { position: "asc" },
      },
    },
  });
  return rows.map(({ id: deckId, builds, ...main }) => ({
    deckId,
    main,
    builds: builds.map(({ changes, ...summary }) => ({
      summary: summaryOf(summary),
      changes: changes.map(storedChangeOf),
    })),
  }));
}
