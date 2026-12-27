/**
 * The cards of every list of a deck at once, to give each its figures (I-55 3.1).
 *
 * Deck building, application: a read for the deck's owner, on the build store.
 *
 * @module deck/builds/deck-build-cards
 */
import {
  buildCardOf,
  type BuildCard,
  type BuildChangeWithCard,
} from "./build-rows";
import type { DeckBuildStore, PlayerDeck } from "./deck-build-store";

/** The main list once, and what each build changes in it. */
export interface DeckBuildCards {
  readonly main: readonly BuildCard[];
  readonly builds: readonly {
    readonly id: string;
    readonly changes: readonly BuildChangeWithCard[];
  }[];
}

/** @returns null when the player has no such deck */
export async function readBuildCards(
  { userId, deckId }: PlayerDeck,
  store: Pick<DeckBuildStore, "readWhole">
): Promise<DeckBuildCards | null> {
  const [deck] = await store.readWhole(userId, [deckId]);
  return deck
    ? {
        main: deck.main.cards.map(buildCardOf),
        builds: deck.builds.map(({ summary: { id }, changes }) => ({
          id,
          changes,
        })),
      }
    : null;
}
