/**
 * The playtests a player recorded with a deck: the main build's, or those of one of its builds,
 * never both together (I-55 7.6).
 *
 * Playtest, Prisma adapter. Every read is scoped to the player: two players who practise the same
 * public deck never see each other's runs.
 *
 * Not responsible for: whose deck it is (the route), nor for what the figures mean
 * (`session-input.ts`).
 *
 * @module playtest/recorded-runs
 */
import "server-only";
import type {
  Prisma,
  PlaytestSession as StoredPlaytestSession,
} from "@prisma/client";
import { buildNames } from "@/lib/deck/builds/prisma-build-rows";
import type { PlayedBuild } from "@/lib/deck/played-build";
import {
  playedBuildsOf,
  runsOfMain,
  versionsOfBuild,
  type PlayedBuilds,
} from "@/lib/deck/prisma-played-builds";
import { logger } from "@/lib/logger";
import type { PlaytestSession } from "./analytics";
import { isSessionDifficulty, isSessionResult } from "./session-enums";
import { summarizeSessions, type SessionSummary } from "./session-input";

/** Rows are capped so one enthusiastic tester cannot make the panel unbounded. */
const MAX_SESSIONS = 500;

/** Whose runs, with which list of the deck. */
export interface RunsAsked {
  readonly deckId: string;
  readonly userId: string;
  /** Left out for the main build. */
  readonly buildId?: string;
}

/** A build with runs, told beside the main build's. */
export interface BuildWithRuns extends PlayedBuild {
  readonly games: number;
  /** Its runs outlive it. */
  readonly isDeleted: boolean;
}

/** The runs of one list, newest first, with their figures. */
export interface RecordedRuns {
  readonly sessions: readonly PlaytestSession[];
  readonly summary: SessionSummary;
  /** The builds played, by name; only beside the main build's runs. */
  readonly builds?: readonly BuildWithRuns[];
}

/**
 * Narrows one stored row to the session the aggregates read.
 *
 * `result` and `difficulty` are plain strings in Postgres, written only
 * through `parseSessionInput`, so a value outside the known sets means a row
 * edited behind the API. A row whose result no aggregate can count is skipped
 * and logged rather than inflating the totals; a difficulty nobody knows is
 * read as not recorded.
 *
 * @param row - the row as Prisma returns it
 * @returns the session, or null when its result is not one the app records
 */
function toPlaytestSession(row: StoredPlaytestSession): PlaytestSession | null {
  if (!isSessionResult(row.result)) {
    logger.warn(
      "Skipping a playtest session with an unknown result",
      "GET /api/decks/:id/playtest-sessions",
      { sessionId: row.id, result: row.result }
    );
    return null;
  }
  return {
    id: row.id,
    deckId: row.deckId,
    userId: row.userId,
    result: row.result,
    turns: row.turns,
    mulliganCount: row.mulliganCount,
    difficulty: isSessionDifficulty(row.difficulty)
      ? row.difficulty
      : undefined,
    notes: row.notes ?? undefined,
    proposedChange: row.proposedChange ?? undefined,
    snapshotId: row.snapshotId ?? undefined,
    cardsSeen: row.cardsSeen ?? undefined,
    additionalCardsSeen: row.additionalCardsSeen ?? undefined,
    createdAt: row.createdAt,
  };
}

/** @returns the runs of one list of the deck, at most {@link MAX_SESSIONS} of them */
export async function readRecordedRuns(
  client: Prisma.TransactionClient,
  asked: RunsAsked
): Promise<RecordedRuns> {
  const { deckId, userId, buildId } = asked;
  const played = await playedBuildsOf(client, deckId);
  const rows = await client.playtestSession.findMany({
    where: {
      deckId,
      userId,
      ...(buildId === undefined
        ? runsOfMain(played)
        : { snapshotId: { in: versionsOfBuild(played, buildId) } }),
    },
    orderBy: { createdAt: "desc" },
    take: MAX_SESSIONS,
  });
  const sessions = rows.flatMap((row) => toPlaytestSession(row) ?? []);
  const runs = { sessions, summary: summarizeSessions(sessions) };
  return buildId === undefined
    ? { ...runs, builds: await buildsWithRuns(client, asked, played) }
    : runs;
}

/** The builds played, under the names they have now; a deleted one keeps the name it was played as. */
async function buildsWithRuns(
  client: Prisma.TransactionClient,
  { deckId, userId }: RunsAsked,
  played: PlayedBuilds
): Promise<readonly BuildWithRuns[]> {
  if (played.size === 0) return [];
  const [names, counts] = await Promise.all([
    buildNames(client, { deckId, userId }),
    client.playtestSession.groupBy({
      by: ["snapshotId"],
      where: { deckId, userId, snapshotId: { in: [...played.keys()] } },
      _count: { _all: true },
    }),
  ]);
  const builds = new Map<string, BuildWithRuns>();
  for (const { snapshotId, _count } of counts) {
    const build = snapshotId === null ? undefined : played.get(snapshotId);
    if (!build) continue;
    const { id } = build;
    const name = names.get(id);
    builds.set(id, {
      id,
      name: name ?? build.name,
      games: (builds.get(id)?.games ?? 0) + _count._all,
      isDeleted: name === undefined,
    });
  }
  return [...builds.values()].sort((a, b) => a.name.localeCompare(b.name));
}
