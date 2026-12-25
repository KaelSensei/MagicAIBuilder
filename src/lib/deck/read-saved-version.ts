/**
 * Reading one saved version of a deck, for the playtest that deals it (I-07, US-07-14-02) and the
 * simulation that compares the deck with it (I-21 slice 5).
 *
 * Deck-building context, browser side. Not responsible for: the request (`snapshot-api.ts`) or
 * turning the version's cards into a deck (`savedVersionDeck`).
 *
 * @module deck/read-saved-version
 */
import { isSignedOutRefusal } from "@/lib/db/deck-api-answer";
import { readPlayedCards, type SavedVersion } from "@/lib/db/snapshot-api";

/**
 * What reading the version answered. `deleted` and `signed-out` are answers
 * and not failures: trying again would meet the same one.
 */
export type SavedVersionAnswer =
  | { readonly kind: "version"; readonly version: SavedVersion }
  | { readonly kind: "deleted" }
  | { readonly kind: "signed-out" };

/**
 * Reads the version.
 *
 * @param deckId - the deck the version belongs to
 * @param snapshotId - the version
 * @returns the version, or why it cannot be read
 * @throws only when trying again may help
 */
export async function readSavedVersion(
  deckId: string,
  snapshotId: string
): Promise<SavedVersionAnswer> {
  try {
    const version = await readPlayedCards(deckId, snapshotId);
    return version === null
      ? { kind: "deleted" }
      : { kind: "version", version };
  } catch (error) {
    if (isSignedOutRefusal(error)) return { kind: "signed-out" };
    throw error;
  }
}
