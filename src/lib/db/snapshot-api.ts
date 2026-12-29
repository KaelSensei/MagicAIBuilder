/**
 * Client-side API helpers for deck snapshots, the History panel's saved
 * versions of a deck. A refused or failed request rejects with a
 * {@link DeckApiError}, as the deck client does, so the panel can tell an
 * ended session (401) from any other failure without reading the message.
 *
 * @module db/snapshot-api
 */
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import type { PlayableSnapshotCard } from "@/lib/deck/snapshot-played-cards";

export interface SnapshotMeta {
  id: string;
  name: string;
  commander: string | null;
  cardCount: number;
  createdAt: string;
}

export interface SnapshotFull extends SnapshotMeta {
  cardList: unknown[];
}

/** A saved version as it is played: its name, its command zone and its main deck. */
export interface SavedVersion {
  readonly name: string;
  readonly cards: readonly PlayableSnapshotCard[];
}

/**
 * The query key of a deck's snapshot list. Whoever saves or deletes a snapshot invalidates it, so
 * that a list open elsewhere in the builder follows.
 */
export function snapshotListKey(deckId: string): readonly string[] {
  return ["deck-snapshots", deckId];
}

/** Longest wait for a read of the snapshots, matching the other deck loading deadlines. */
export const SNAPSHOT_LIST_TIMEOUT_MS = 15_000;

/**
 * The route's own `error` text, or an empty string when the body is not JSON
 * or carries none. Only that field is read, never the whole body.
 */
async function routeErrorText(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      return body.error;
    }
  } catch {
    // Not JSON (a proxy error page, say): the status is all there is.
  }
  return "";
}

/**
 * Rejects with the answer's status and the route's `error` text, or
 * `fallback` when the route sent none. The text is diagnostic: it is logged,
 * never shown to the player (I-01).
 */
async function rejectRefusal(
  response: Response,
  operation: string,
  fallback: string
): Promise<never> {
  const detail = (await routeErrorText(response)) || fallback;
  throw new DeckApiError(operation, response.status, detail);
}

/**
 * Load a deck's snapshot list, aborting after {@link SNAPSHOT_LIST_TIMEOUT_MS}
 * (including body reading) so the history panel can show its error state.
 * @param deckId - Deck whose snapshots are listed.
 * @returns Snapshot metadata, newest first as returned by the API.
 * @throws {DeckApiError} when the route refuses or fails.
 */
export async function listSnapshots(deckId: string): Promise<SnapshotMeta[]> {
  const res = await fetch(`/api/decks/${encodeURIComponent(deckId)}/snapshots`, {
    signal: AbortSignal.timeout(SNAPSHOT_LIST_TIMEOUT_MS),
  });
  if (!res.ok) {
    return rejectRefusal(res, "listSnapshots", "Failed to fetch snapshots");
  }
  return res.json();
}

/**
 * Read the cards one snapshot plays, to compare the deck with them (I-82) or
 * to playtest that version (I-07).
 * @returns The version as saved, or null when the snapshot is no longer there
 *   (404): it was deleted, which is no failure.
 * @throws {DeckApiError} when the route refuses or fails otherwise.
 */
export async function readPlayedCards(
  deckId: string,
  snapshotId: string
): Promise<SavedVersion | null> {
  const res = await fetch(
    `/api/decks/${encodeURIComponent(deckId)}/snapshots/${encodeURIComponent(snapshotId)}`,
    { signal: AbortSignal.timeout(SNAPSHOT_LIST_TIMEOUT_MS) }
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    return rejectRefusal(res, "readPlayedCards", "Failed to read snapshot");
  }
  return res.json();
}

/**
 * Read every card of a snapshot, zone by zone, to compare it with a build (I-55 3.8).
 * @returns null when the snapshot is no longer there (404).
 * @throws {DeckApiError} when the route refuses or fails otherwise.
 */
export async function fetchSnapshotCards(
  deckId: string,
  snapshotId: string
): Promise<readonly BuildCard[] | null> {
  const res = await fetch(
    `/api/decks/${encodeURIComponent(deckId)}/snapshots/${encodeURIComponent(snapshotId)}/cards`,
    { signal: AbortSignal.timeout(SNAPSHOT_LIST_TIMEOUT_MS) }
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    return rejectRefusal(res, "fetchSnapshotCards", "Failed to read snapshot");
  }
  const { cards }: { readonly cards: readonly BuildCard[] } = await res.json();
  return cards;
}

/**
 * Save the deck as it is now under `name`.
 * @throws {DeckApiError} when the route refuses or fails, with its `error` text.
 */
export async function createSnapshot(deckId: string, name: string): Promise<SnapshotFull> {
  const res = await fetch(`/api/decks/${deckId}/snapshots`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    return rejectRefusal(res, "createSnapshot", "Failed to create snapshot");
  }
  return res.json();
}

/**
 * Delete one snapshot of the deck.
 * @throws {DeckApiError} when the route refuses or fails.
 */
export async function deleteSnapshot(deckId: string, snapshotId: string): Promise<void> {
  const res = await fetch(`/api/decks/${deckId}/snapshots/${snapshotId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    return rejectRefusal(res, "deleteSnapshot", "Failed to delete snapshot");
  }
}

/**
 * Put the deck back as the snapshot holds it.
 * @param expectedVersion - The only deck version it may replace; without one, whatever the deck
 *   holds is replaced.
 * @throws {DeckApiError} when the route refuses or fails; 409 when the deck has changed since
 *   `expectedVersion`, and nothing was written.
 */
export async function restoreSnapshot(
  deckId: string,
  snapshotId: string,
  expectedVersion?: number
): Promise<unknown> {
  const query = expectedVersion === undefined ? "" : `?expectedVersion=${expectedVersion}`;
  const res = await fetch(`/api/decks/${deckId}/snapshots/${snapshotId}/restore${query}`, {
    method: "POST",
  });
  if (!res.ok) {
    return rejectRefusal(res, "restoreSnapshot", "Failed to restore snapshot");
  }
  return res.json();
}
