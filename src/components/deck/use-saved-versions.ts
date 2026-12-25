"use client";
/**
 * The saved versions a deck can be compared with, and the library of the one chosen (I-21
 * requirement 4.1).
 *
 * Deck analysis (client). The list and the version come from the routes the History panel and the
 * playtest of a saved version already read. A version is played by the deck's own format and table,
 * which a snapshot does not store (`savedVersionDeck`).
 * Not responsible for: the games, or the words on screen (`OpeningSimulationVersion`).
 *
 * @module components/deck/use-saved-versions
 */
import { useMemo } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import type { TableSize } from "@/lib/deck/cards-drawn";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { readSavedVersion } from "@/lib/deck/read-saved-version";
import { savedVersionDeck } from "@/lib/deck/saved-version-deck";
import type { Deck } from "@/lib/deck/types";
import { isSignedOutRefusal } from "@/lib/db/deck-api-answer";
import {
  listSnapshots,
  snapshotListKey,
  type SnapshotMeta,
} from "@/lib/db/snapshot-api";
import {
  readLibrary,
  type SimulatedLibrary,
  type SimulationGap,
} from "@/lib/playtest/opening-simulation/simulated-library";

/**
 * Why there is nothing to read yet, or nothing at all. `signed-out`: versions are kept on an
 * account, and there is none (a guest's deck) or its session ended.
 */
type Unread =
  | { readonly kind: "loading" }
  | { readonly kind: "signed-out" }
  | { readonly kind: "failed"; readonly retry: () => void };

/** The deck's saved versions, newest first; an empty list is a deck that has none. */
export type SavedVersions =
  | Unread
  | { readonly kind: "list"; readonly versions: readonly SnapshotMeta[] };

/** The version chosen, ready to be simulated, or why it is not. */
export type ChosenVersion =
  | Unread
  | { readonly kind: "deleted" }
  | { readonly kind: "gap"; readonly reason: SimulationGap }
  | {
      readonly kind: "ready";
      readonly id: string;
      readonly name: string;
      readonly library: SimulatedLibrary;
    };

/** What a query without data shares that says why. */
interface UnansweredQuery {
  readonly error: Error | null;
  readonly refetch: () => unknown;
}

/** TanStack Query clears the error of a query without data once it is asked again. */
function unread({ error, refetch }: UnansweredQuery): Unread {
  if (error === null) return { kind: "loading" };
  if (isSignedOutRefusal(error)) return { kind: "signed-out" };
  return { kind: "failed", retry: () => void refetch() };
}

/**
 * Reads the deck's saved versions. The History panel marks the list out of date when it saves or
 * deletes one (`snapshotListKey`), so a version saved while the simulation is open appears in it.
 *
 * @param deckId - the deck; a guest's asks the server for nothing
 */
export function useSavedVersions(deckId: string): SavedVersions {
  const isGuest = isGuestDeckId(deckId);
  const list = useQuery({
    queryKey: snapshotListKey(deckId),
    queryFn: isGuest ? skipToken : () => listSnapshots(deckId),
    retry: false,
  });
  if (isGuest) return { kind: "signed-out" };
  if (list.data === undefined) return unread(list);
  return { kind: "list", versions: list.data };
}

/**
 * Reads the library of a saved version.
 *
 * @param deck - the deck the version belongs to, as the builder holds it now
 * @param versionId - the version; null while none is chosen, which reads nothing
 * @param table - the table both lists are played at
 * @returns null while none is chosen
 */
export function useChosenVersion(
  deck: Deck,
  versionId: string | null,
  table: TableSize
): ChosenVersion | null {
  const query = useQuery({
    queryKey: [...snapshotListKey(deck.id), versionId],
    queryFn:
      versionId === null
        ? skipToken
        : () => readSavedVersion(deck.id, versionId),
    // A version's cards never change, but it may be deleted: read again for each choice.
    gcTime: 0,
    retry: false,
  });
  const answer = query.data;
  const reading = useMemo(
    () =>
      answer?.kind === "version"
        ? readLibrary(savedVersionDeck(deck, answer.version.cards), table)
        : null,
    [answer, deck, table]
  );

  if (versionId === null) return null;
  if (answer === undefined) return unread(query);
  if (answer.kind !== "version") return answer;
  // `reading` is null only without a version, which the line above has ruled out.
  if (reading === null) return { kind: "loading" };
  if (reading.kind === "unknown")
    return { kind: "gap", reason: reading.reason };
  return {
    kind: "ready",
    id: versionId,
    name: answer.version.name,
    library: reading.library,
  };
}
