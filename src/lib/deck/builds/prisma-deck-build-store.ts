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
import { MAX_BUILDS_PER_DECK } from "./build-limits";
import { buildSlug } from "./build-slug";
import type {
  BuildSummary,
  DeckBuildStore,
  NewBuild,
  PlayerDeck,
} from "./deck-build-store";
import { mainFingerprint } from "./main-fingerprint";
import { changeColumns, storedChangeOf } from "./stored-change";

const MAIN = { format: true, cards: true } as const satisfies Prisma.DeckSelect;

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

    list: async (deck) => {
      const row = await client.deck.findFirst({
        where: owned(deck),
        select: {
          ...MAIN,
          builds: { select: SUMMARY, orderBy: { position: "asc" } },
        },
      });
      if (row === null) return null;
      const { builds, ...main } = row;
      return { main, builds: builds.map(summaryOf) };
    },

    find: async ({ buildId, ...deck }) => {
      const row = await client.deckBuild.findFirst({
        where: { id: buildId, deck: owned(deck) },
        select: {
          ...SUMMARY,
          deck: { select: MAIN },
          changes: { orderBy: { position: "asc" } },
        },
      });
      if (row === null) return null;
      const { deck: main, changes, ...summary } = row;
      return {
        main,
        summary: summaryOf(summary),
        changes: changes.map(storedChangeOf),
      };
    },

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

    remove: async ({ buildId, ...deck }) => {
      const { count } = await client.deckBuild.deleteMany({
        where: { id: buildId, deck: owned(deck) },
      });
      return count === 0 ? "not-found" : "removed";
    },
  };
}

/**
 * Holds the deck until the transaction ends, so that two creations count its builds one after the
 * other, and no card write lands between the fingerprint and the build: every card write updates
 * its deck, which this lock makes wait
 * (https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS, read 2026-12-27).
 */
async function createIn(
  tx: Prisma.TransactionClient,
  deck: PlayerDeck,
  { details, changes, mainFingerprint: expected }: NewBuild
): ReturnType<DeckBuildStore["create"]> {
  const { deckId, userId } = deck;
  const held = await tx.$executeRaw`
    SELECT 1 FROM "Deck"
    WHERE "id" = ${deckId} AND "userId" = ${userId}
    FOR NO KEY UPDATE`;
  if (held === 0) return { kind: "not-found" };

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
        createMany: {
          data: changes.map(changeColumns).map((columns) => ({
            ...columns,
            expected: jsonOrNull(columns.expected),
            value: jsonOrNull(columns.value),
          })),
        },
      },
    },
    select: SUMMARY,
  });
  return { kind: "created", summary: summaryOf(row) };
}

/** An empty column, not the JSON word `null`. */
const jsonOrNull = (value: unknown) =>
  value === null ? Prisma.DbNull : toJsonPayload(value);
