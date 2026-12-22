"use client";
/**
 * The list a deck was last goldfished with (I-82): the latest recorded
 * playtest, then the cards of the snapshot it was filed under.
 *
 * Playtest context, browser side. The recorded playtests come from the cache
 * `usePlaytestHistory` owns, which a newly recorded run invalidates. The
 * snapshot's cards are private to the owner and may be deleted, so they are
 * read again each time a reader mounts and dropped when it unmounts.
 *
 * @module hooks/useLastPlayedList
 */
import { skipToken, useQuery } from "@tanstack/react-query";
import { isSignedOutRefusal } from "@/lib/db/deck-api-answer";
import { readPlayedCards } from "@/lib/db/snapshot-api";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import type { PlayedSnapshotCard } from "@/lib/deck/snapshot-played-cards";
import type { PlaytestSession } from "@/lib/playtest/analytics";
import { usePlaytestHistory } from "./usePlaytestHistory";

/**
 * What is known of the list last played.
 *
 * `signed-out`: playtests are recorded on an account, and there is none (a
 * guest's deck) or its session ended. `no-saved-list`: the latest playtest
 * holds no snapshot, because it was deleted or because the run was recorded
 * before runs were filed under one; an earlier playtest is never used in its
 * place.
 */
export type LastPlayedList =
  | { readonly kind: "loading" }
  | { readonly kind: "signed-out" }
  | { readonly kind: "failed"; readonly retry: () => void }
  | { readonly kind: "no-playtest" }
  | { readonly kind: "no-saved-list"; readonly playtest: PlaytestSession }
  | {
      readonly kind: "list";
      readonly playtest: PlaytestSession;
      readonly cards: readonly PlayedSnapshotCard[];
    };

/** What the two queries share that says why their data is not there. */
interface UnansweredQuery {
  readonly error: Error | null;
  readonly refetch: () => unknown;
}

/**
 * Reads a query without data: on its way, refused for want of a session, or
 * failed. TanStack Query clears the error of such a query when it is asked
 * again, so a retry reads as on its way.
 */
function unanswered({ error, refetch }: UnansweredQuery): LastPlayedList {
  if (error === null) return { kind: "loading" };
  if (isSignedOutRefusal(error)) return { kind: "signed-out" };
  return { kind: "failed", retry: () => void refetch() };
}

/**
 * Reads the list the deck was last goldfished with.
 *
 * @param deckId - The deck; a guest's asks the server for nothing.
 * @param savedListsRevision - Changes whenever a snapshot of the deck is
 *   deleted, so a deleted list is not shown from memory.
 * @returns The list, or why there is none.
 */
export function useLastPlayedList(
  deckId: string,
  savedListsRevision: number
): LastPlayedList {
  const isGuest = isGuestDeckId(deckId);
  const history = usePlaytestHistory(isGuest ? null : deckId);
  // The route answers the runs newest first.
  const playtest = history.data?.sessions[0];
  const snapshotId = playtest?.snapshotId;
  const played = useQuery({
    queryKey: [
      "playtest",
      "played-cards",
      deckId,
      snapshotId,
      savedListsRevision,
    ],
    queryFn: snapshotId ? () => readPlayedCards(deckId, snapshotId) : skipToken,
    gcTime: 0,
    retry: false,
  });

  if (isGuest) return { kind: "signed-out" };
  if (history.data === undefined) return unanswered(history);
  if (playtest === undefined) return { kind: "no-playtest" };
  if (!snapshotId) return { kind: "no-saved-list", playtest };
  if (played.data === undefined) return unanswered(played);
  if (played.data === null) return { kind: "no-saved-list", playtest };
  return { kind: "list", playtest, cards: played.data.cards };
}
