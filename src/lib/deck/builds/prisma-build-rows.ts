/**
 * The `DeckBuild` and `DeckBuildChange` rows, as every write of a deck's builds stores them.
 *
 * Deck building, shared by the Prisma adapters of `deck-build-store.ts`. Each function runs in the
 * caller's transaction.
 *
 * @module deck/builds/prisma-build-rows
 */
import "server-only";
import { Prisma } from "@prisma/client";
import { toJsonPayload } from "@/lib/db/json-payload";
import type { BuildChangeWithCard } from "./build-rows";
import { buildSlug } from "./build-slug";
import type {
  BuildSummary,
  DeckWithBuilds,
  NewBuild,
  PlayerDeck,
} from "./deck-build-store";
import { changeColumns, storedChangeOf } from "./stored-change";

/** The columns of the main build, its cards included. */
export const MAIN = {
  name: true,
  format: true,
  version: true,
  targetBracket: true,
  manualBracket: true,
  cards: true,
} as const satisfies Prisma.DeckSelect;

/** The columns of {@link BuildSummary}. */
export const SUMMARY = {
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

/** @returns the row as the port gives it */
export const summaryOf = ({
  _count,
  ...columns
}: SummaryRow): BuildSummary => ({
  ...columns,
  changeCount: _count.changes,
});

/**
 * Holds the deck until the transaction ends, so that two writes of its builds go one after the
 * other, and no card write lands between the fingerprint and the build: every card write updates
 * its deck, which this lock makes wait
 * (https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS, read 2026-12-27).
 *
 * @returns false when the player has no such deck
 */
export async function holdDeck(
  tx: Prisma.TransactionClient,
  { deckId, userId }: PlayerDeck
): Promise<boolean> {
  const held = await tx.$executeRaw`
    SELECT 1 FROM "Deck"
    WHERE "id" = ${deckId} AND "userId" = ${userId}
    FOR NO KEY UPDATE`;
  return held > 0;
}

/** Where a new build goes: its deck, and the builds it differs from and comes after. */
interface NewPlace {
  readonly deckId: string;
  readonly others: readonly Pick<BuildSummary, "slug" | "position">[];
}

/** Stores a build last in its deck, with its changes, at an address of its own. */
export async function addBuild(
  tx: Prisma.TransactionClient,
  { deckId, others }: NewPlace,
  { details, changes }: Pick<NewBuild, "details" | "changes">
): Promise<BuildSummary> {
  const row = await tx.deckBuild.create({
    data: {
      ...details,
      deckId,
      slug: buildSlug(
        details.name,
        others.map(({ slug }) => slug)
      ),
      position: Math.max(-1, ...others.map(({ position }) => position)) + 1,
      changes: { createMany: { data: rowsOf(changes) } },
    },
    select: SUMMARY,
  });
  return summaryOf(row);
}

/** Replaces every change of a build: at most 150 small rows, in the transaction that read them. */
export async function replaceChanges(
  tx: Prisma.TransactionClient,
  buildId: string,
  changes: readonly BuildChangeWithCard[]
): Promise<void> {
  await tx.deckBuild.update({
    where: { id: buildId },
    // Not the whole row: a column whose migration is still to come would fail the write.
    select: { id: true },
    data: {
      updatedAt: new Date(),
      changes: { deleteMany: {}, createMany: { data: rowsOf(changes) } },
    },
  });
}

/** The changes as rows, each at its place. */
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

/** @returns the name of each build the player's deck has now, by id */
export async function buildNames(
  client: Prisma.TransactionClient,
  { deckId, userId }: PlayerDeck
): Promise<ReadonlyMap<string, string>> {
  const rows = await client.deckBuild.findMany({
    where: { deck: { id: deckId, userId } },
    select: { id: true, name: true },
  });
  return new Map(rows.map(({ id, name }) => [id, name]));
}

/** @returns those of these decks that are the player's, each with every build of it */
export async function readWhole(
  client: Prisma.TransactionClient,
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
