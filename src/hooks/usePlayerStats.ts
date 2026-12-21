"use client";
/**
 * Reads the signed-in player's statistics, for one year or over all their
 * decks, from `GET /api/user/stats` (I-60 slice 2, requirement 3.1), and owns
 * the query key TanStack Query caches them under.
 *
 * Deck analysis, browser side. The `/stats` page renders the current year
 * in-process and hands it over as initial data, so only another year the
 * player picks, all decks, or a retry, reaches the route.
 *
 * @module hooks/usePlayerStats
 */
import { useQuery } from "@tanstack/react-query";
import { withRequestDeadline } from "@/lib/async/request-deadline";
import type { PlayerStatsReport } from "@/lib/deck/player-stats-report";

/**
 * How long a report is reused before it is read again. The counts change only
 * when the player saves a deck, so a few minutes is safe.
 */
const STATS_STALE_MS = 5 * 60_000;

/** The decks to count: those active in one calendar year, or every deck. */
export type StatsChoice =
  | { readonly scope: "active"; readonly year: number }
  | { readonly scope: "all" };

/**
 * The TanStack Query key of one choice's report.
 *
 * @param choice - the decks counted
 */
export function playerStatsKey(choice: StatsChoice) {
  return ["player-stats", choice] as const;
}

/**
 * The caller's statistics for one choice of decks.
 *
 * @param choice - the decks to count
 * @param initialReport - the report the page rendered on the server, or null
 *   when that read failed; used only for its own year
 * @returns the react-query result; an error carries no detail the page shows
 */
export function usePlayerStats(
  choice: StatsChoice,
  initialReport: PlayerStatsReport | null
) {
  return useQuery({
    queryKey: playerStatsKey(choice),
    queryFn: () => fetchPlayerStats(choice),
    initialData: answersChoice(initialReport, choice)
      ? initialReport
      : undefined,
    staleTime: STATS_STALE_MS,
    retry: false,
  });
}

/** Whether the page's own report is the one the choice asks for. */
function answersChoice(
  report: PlayerStatsReport | null,
  choice: StatsChoice
): report is PlayerStatsReport {
  return choice.scope === "active" && report?.year === choice.year;
}

/** The query string that asks the route for a choice. */
function queryOf(choice: StatsChoice): string {
  return choice.scope === "all" ? "scope=all" : `year=${choice.year}`;
}

/**
 * Reads one choice from the route; any non-2xx answer is an error, and so is a
 * read still unanswered after the request deadline (I-04), so the page offers
 * its retry instead of loading forever.
 */
function fetchPlayerStats(choice: StatsChoice): Promise<PlayerStatsReport> {
  const url = `/api/user/stats?${queryOf(choice)}`;
  return withRequestDeadline(async (signal) => {
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`Player stats failed (${response.status})`);
    }
    const report: PlayerStatsReport = await response.json();
    return report;
  });
}
