/**
 * What the deck store holds after a reading of the library: the decks, the
 * failure and how many decks are missing.
 *
 * Deck-building context, pure. Not responsible for reading the pages
 * (`deck-library-read.ts`) nor for which reading is the latest (the store).
 *
 * @module deck/deck-library-merge
 */
import type { ApiDeck } from "@/lib/db/deck-api";
import type { DeckLibraryReading } from "@/lib/deck/deck-library-read";
import { apiDeckToStoreDeck, isDeckStub } from "@/lib/deck/store-factories";
import type { Deck } from "@/lib/deck/types";

/** The store's decks, by id. */
type HeldDecks = Readonly<Record<string, Deck>>;

/** The store's listing fields. */
export interface DeckLibraryState {
  readonly decks: Record<string, Deck>;
  readonly loadError: string | null;
  readonly unlistedDeckCount: number;
  readonly isLibraryWhole: boolean;
}

/**
 * The listed deck, or the copy the store holds when its cards are loaded: the
 * listing carries no cards, so taking it would empty an open deck. That copy
 * still takes the folder, the last edit and the builds from the listing: My Decks
 * filters, sorts and shows them, and no action of the store keeps them current.
 */
function listedOrLoaded(listed: ApiDeck, held: Deck | undefined): Deck {
  const incoming = apiDeckToStoreDeck(listed);
  if (!held || isDeckStub(held)) return incoming;
  const { folderId, updatedAt, builds } = incoming;
  return { ...held, folderId, updatedAt, builds };
}

/**
 * The store's record of a failed listing: diagnostic text for the log, never
 * shown to the player (I-04).
 */
export function listingFailure(error: unknown): string {
  return error instanceof Error ? error.message : "Failed to load decks";
}

/**
 * The store's listing after one reading of the library.
 *
 * A whole reading is the truth: a held deck it does not list was deleted
 * elsewhere and goes. A partial one cannot tell a deleted deck from one on the
 * page that failed, so every held deck stays.
 *
 * @param held - the decks the store holds, some with their cards loaded
 * @param reading - what `readDeckLibrary` found
 * @returns the decks to hold, the failure and the count of missing decks
 */
export function libraryAfterReading(
  held: HeldDecks,
  reading: DeckLibraryReading<ApiDeck>
): DeckLibraryState {
  const listed = Object.fromEntries(
    reading.decks.map((deck) => [deck.id, listedOrLoaded(deck, held[deck.id])])
  );
  if (reading.kind === "whole") {
    return {
      decks: listed,
      loadError: null,
      unlistedDeckCount: 0,
      isLibraryWhole: true,
    };
  }
  const decks = { ...held, ...listed };
  const missing = reading.total - Object.keys(decks).length;
  return {
    decks,
    loadError: listingFailure(reading.error),
    unlistedDeckCount: Math.max(0, missing),
    isLibraryWhole: false,
  };
}
