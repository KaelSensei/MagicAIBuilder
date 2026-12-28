"use client";
/**
 * Reads a deck's recorded playtests back from the sessions route, and owns the
 * query key under which TanStack Query caches them.
 *
 * Playtest context, browser side. The history panel renders what this hook
 * returns; `useRecordPlaytestSession` invalidates its key after storing a run,
 * which is why the key is built here and nowhere else.
 *
 * @module hooks/usePlaytestHistory
 */
import { useQuery } from "@tanstack/react-query";

import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { PlaytestSession } from "@/lib/playtest/analytics";
import type { SessionSummary } from "@/lib/playtest/session-input";

export interface PlaytestHistory {
  readonly sessions: readonly PlaytestSession[];
  readonly summary: SessionSummary;
  /** The builds with runs of their own, beside the main build's (I-55 7.6). */
  readonly builds?: readonly BuildPlayed[];
}

/** A build the player recorded runs with. */
export interface BuildPlayed {
  readonly id: string;
  readonly name: string;
  readonly games: number;
  readonly isDeleted: boolean;
}

/**
 * The TanStack Query key of one deck's playtest history.
 *
 * Every reader and every invalidation of the history goes through this
 * function: a key spelled inline elsewhere would silently stop matching the
 * cached entry the next time its shape changed.
 *
 * Without a build it is the main build's key, and the start of each build's:
 * invalidating it makes every history of the deck stale.
 *
 * @param deckId - the deck, or null while no deck is open (the query is then disabled)
 * @param buildId - the build whose runs are read; left out for the main build
 */
export function playtestHistoryKey(deckId: string | null, buildId?: string) {
  const main = ["playtest", "history", deckId] as const;
  return buildId === undefined ? main : ([...main, buildId] as const);
}

/**
 * The caller's recorded playtests for a deck, with their aggregate summary.
 *
 * The route answers 404 for a deck the caller does not own — including one that
 * simply is not theirs — so a miss is a normal outcome here rather than an
 * error worth retrying or surfacing. Any other failure, including a 500, is a
 * real error and must not look like an empty history: the query fails with a
 * `DeckApiError`, whose status tells an ended session (401) from the rest.
 *
 * @param deckId - deck to read history for, or null to skip the query
 * @param buildId - the build whose runs to read; left out for the main build's
 * @returns the react-query result for that deck's history
 */
export function usePlaytestHistory(deckId: string | null, buildId?: string) {
  const query =
    buildId === undefined ? "" : `?build=${encodeURIComponent(buildId)}`;
  return useQuery({
    queryKey: playtestHistoryKey(deckId, buildId),
    queryFn: async (): Promise<PlaytestHistory | null> => {
      const response = await fetch(
        `/api/decks/${deckId}/playtest-sessions${query}`
      );
      if (response.status === 404) return null;
      if (!response.ok) {
        throw new DeckApiError("usePlaytestHistory", response.status);
      }
      const history: PlaytestHistory = await response.json();
      // JSON carries `createdAt` as an ISO string. Restore the Date the session
      // type promises: the comparison panel orders deck versions by it.
      return {
        ...history,
        sessions: history.sessions.map((session) => ({
          ...session,
          createdAt: new Date(session.createdAt),
        })),
      };
    },
    enabled: !!deckId,
    retry: false,
  });
}
