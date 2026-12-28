/**
 * The builds of a player's decks as the count of copies reads them (I-55 8.1, 8.2), and which ones
 * the player keeps assembled separately or shows with their deck (9.1).
 *
 * Deck building, Prisma adapter, part of `prisma-deck-build-store.ts`; the collection's reads call
 * it too. Three statements at most, whatever the number of decks and builds, and one when none has
 * a build.
 *
 * Each mark is read apart from the rest: until its migration is applied no build has it, and every
 * other read of a build works.
 *
 * @module deck/builds/prisma-counted-builds
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  isMissingColumn,
  isMissingTable,
  noneWhileMissing,
} from "@/lib/db/prisma-errors";
import { SHOWN_WITH_DECK } from "./build-visibility";
import type { CountedBuild } from "./deck-build-store";
import { storedChangeOf } from "./stored-change";

/** The Prisma client members these reads call. */
type BuildsClient = Pick<PrismaClient, "deckBuild">;

/**
 * How many builds a deck has, for a query that reads decks: it joins that query's statement, so a
 * read learns at no cost that no deck has any.
 */
export const BUILD_COUNT = {
  select: { builds: true },
} as const satisfies Prisma.DeckCountOutputTypeDefaultArgs;

/**
 * @param deckIds - the decks asked for, or null for every deck of the player
 * @returns the builds of those of them that are the player's: by deck, then in the player's order
 */
export async function readCountedBuilds(
  client: BuildsClient,
  userId: string,
  deckIds: readonly string[] | null
): Promise<readonly CountedBuild[]> {
  if (deckIds?.length === 0) return [];
  const where = buildsOf(userId, deckIds);
  const rows = await noneWhileMissing(
    isMissingTable,
    client.deckBuild.findMany({
      where,
      select: {
        id: true,
        deckId: true,
        name: true,
        changes: { orderBy: { position: "asc" } },
      },
      orderBy: [{ deckId: "asc" }, { position: "asc" }],
    })
  );
  if (rows.length === 0) return [];
  const separate = new Set(await separateBuildIds(client, where));
  return rows.map(({ changes, ...build }) => ({
    ...build,
    assembledSeparately: separate.has(build.id),
    changes: changes.map(storedChangeOf),
  }));
}

/**
 * @param where - whose builds: the caller answers for the player's id in it
 * @returns the ids of those marked as assembled separately
 */
export const separateBuildIds = (
  client: BuildsClient,
  where: Prisma.DeckBuildWhereInput
): Promise<readonly string[]> =>
  markedBuildIds(client, { ...where, assembledSeparately: true });

/**
 * @param where - whose builds: the caller answers for the player's id in it
 * @returns the ids of those the player shows with their deck (9.1)
 */
export const shownBuildIds = (
  client: BuildsClient,
  where: Prisma.DeckBuildWhereInput
): Promise<readonly string[]> =>
  markedBuildIds(client, { ...where, visibility: SHOWN_WITH_DECK });

/** @param where - names the mark; until its migration is applied, no build has it */
async function markedBuildIds(
  client: BuildsClient,
  where: Prisma.DeckBuildWhereInput
): Promise<readonly string[]> {
  const rows = await noneWhileMissing(
    isMissingColumn,
    client.deckBuild.findMany({ where, select: { id: true } })
  );
  return rows.map(({ id }) => id);
}

/** The builds of the player's decks, or of those of them asked for. */
export const buildsOf = (
  userId: string,
  deckIds: readonly string[] | null
) => ({
  deck: { userId, ...(deckIds && { id: { in: [...deckIds] } }) },
});
