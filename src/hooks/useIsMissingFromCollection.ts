"use client";
/**
 * Whether a deck row asks for a card the player lacks, and an owned card could take its place
 * (I-76 requirement 9.1).
 *
 * Deck building (client). A hint for the row's menu, from what the browser holds: the server counts
 * the collection again and may still answer that the card is owned. Copies count in any printing
 * (2.3), unlike the row's Owned / Buy badge, which counts the exact one.
 *
 * @module hooks/useIsMissingFromCollection
 */
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import {
  useCollectionStore,
  type CollectionStore,
} from "@/lib/collection/store";
import { useDeckStore, type DeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { isBasicLand } from "@/lib/scryfall/type-line";

/**
 * @param card - a row of the open deck
 * @returns false for a basic land, a card out of the main deck or in the command zone, and a deck
 *   that is not a Commander deck with its commander
 */
export function useIsMissingFromCollection(card: DeckCard): boolean {
  const isReplaceable = useDeckStore((state) => isInMainDeck(state, card.id));
  const copies = useCollectionStore((state) => copiesNamed(state, card.name));
  return isReplaceable && !isBasicLand(card.typeLine) && copies < card.quantity;
}

function isInMainDeck(
  { activeDeckId, decks }: Pick<DeckStore, "activeDeckId" | "decks">,
  cardId: string
): boolean {
  const deck = activeDeckId === null ? undefined : decks[activeDeckId];
  return (
    deck?.format === "commander" &&
    deck.commander !== null &&
    deck.cards.some(({ id, zone }) => id === cardId && zone === "main")
  );
}

function copiesNamed(
  {
    collectionCards,
    collectionCardsFoil,
  }: Pick<CollectionStore, "collectionCards" | "collectionCardsFoil">,
  name: string
): number {
  const key = oracleNameKey(name);
  return [
    ...Object.values(collectionCards),
    ...Object.values(collectionCardsFoil),
  ].reduce(
    (copies, owned) =>
      oracleNameKey(owned.name) === key ? copies + owned.quantity : copies,
    0
  );
}
