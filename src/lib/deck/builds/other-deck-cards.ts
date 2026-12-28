/**
 * The cards a build takes from another deck of the player (I-55 2.3).
 *
 * Deck building, application, on the `DeckBuildStore` port. The other deck is only read, and only
 * its main build: its own builds, versions, playtests, comments and ratings stay with it. Its cards
 * come without their private notes, in the printings it holds, as a saved version's do.
 *
 * Not responsible for the difference with the main build, nor for its limits
 * (`deck-build-use-cases.ts`).
 *
 * @module deck/builds/other-deck-cards
 */
import { buildCardOf, type BuildCard } from "./build-rows";
import type { DeckBuildStore, PlayerDeck } from "./deck-build-store";

/** The deck that gets the build. */
interface DeckOfTheBuild extends PlayerDeck {
  readonly format: string;
}

/** The cards of the other deck, or why they make no build. */
export type OtherDeckCards =
  | { readonly kind: "read"; readonly cards: readonly BuildCard[] }
  /** No deck of the player has this id: another player's answers the same. */
  | { readonly kind: "source-deck-not-found" }
  | { readonly kind: "same-deck" }
  /** Its cards are judged by other rules: another format is another deck (I-55 1.6). */
  | { readonly kind: "other-format" }
  /** Its main build holds no card. */
  | { readonly kind: "empty-list" };

/**
 * @param sourceDeckId - the deck to read, as the request names it
 * @param deck - the deck that gets the build
 * @throws when the store fails
 */
export async function cardsOfOtherDeck(
  sourceDeckId: string,
  deck: DeckOfTheBuild,
  store: Pick<DeckBuildStore, "readMain">
): Promise<OtherDeckCards> {
  const { userId, deckId, format } = deck;
  if (sourceDeckId === deckId) return { kind: "same-deck" };
  const other = await store.readMain({ userId, deckId: sourceDeckId });
  if (other === null) return { kind: "source-deck-not-found" };
  if (other.format !== format) return { kind: "other-format" };
  if (other.cards.length === 0) return { kind: "empty-list" };
  return { kind: "read", cards: other.cards.map(buildCardOf) };
}
