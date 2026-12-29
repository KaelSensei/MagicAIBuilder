/**
 * Which saved versions of a deck are the lists of its builds, in PostgreSQL (I-55 7.6).
 *
 * Deck building, Prisma adapter. The mark is in the stored card list (`played-build.ts`), so the
 * database reads it there: no card list travels, however many versions the deck has.
 *
 * @module deck/prisma-played-builds
 */
import "server-only";
import type { Prisma } from "@prisma/client";
import { playedBuildIn, type PlayedBuild } from "./played-build";

/** The builds played, by the id of the snapshot that holds the list played. */
export type PlayedBuilds = ReadonlyMap<string, PlayedBuild>;

/**
 * Reads them for one deck. Whose deck it is must have been checked.
 *
 * @param client - the shared client, or the caller's transaction
 * @returns empty for a deck whose main build alone was played
 */
export async function playedBuildsOf(
  client: Pick<Prisma.TransactionClient, "$queryRaw">,
  deckId: string
): Promise<PlayedBuilds> {
  const rows = await client.$queryRaw<
    readonly { readonly id: string; readonly build: unknown }[]
  >`
    SELECT "id", "cardList" #> '{0,build}' AS "build"
    FROM "DeckSnapshot"
    WHERE "deckId" = ${deckId} AND "cardList" #> '{0,build}' IS NOT NULL`;
  return new Map(
    rows.flatMap(({ id, build }) => {
      const played = playedBuildIn(build);
      return played ? [[id, played]] : [];
    })
  );
}

/** @returns the ids of the versions of that build */
export const versionsOfBuild = (
  played: PlayedBuilds,
  buildId: string
): string[] =>
  [...played].flatMap(([id, build]) => (build.id === buildId ? [id] : []));

/**
 * Keeps the runs of the main build only: those of its versions, and those whose version is gone,
 * which a run of a build never is (`versionKeptForRuns`).
 *
 * @returns no filter at all for a deck whose main build alone was played
 */
export const runsOfMain = (
  played: PlayedBuilds
): Prisma.PlaytestSessionWhereInput =>
  played.size === 0
    ? {}
    : {
        OR: [
          { snapshotId: null },
          { snapshotId: { notIn: [...played.keys()] } },
        ],
      };
