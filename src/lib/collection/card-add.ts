/**
 * Client half of the `POST /api/collection` contract: the body an add sends,
 * and where the row it answers with goes in the store's maps.
 *
 * Edits to a row already held go through `card-patch.ts`.
 *
 * @module collection/card-add
 */

import type { CollectionMaps } from "./card-patch";
import type { AddToCollectionInput, CollectionCard } from "./types";

/**
 * Adds copies of one printing to the signed-in player's collection.
 *
 * @param input - the printing, its finish and how many copies; one non-foil copy by default
 * @returns the row as the server saved it, with the copies it already held
 * @throws when the request fails or the server refuses it
 */
export async function postCollectionCard(
  input: AddToCollectionInput
): Promise<CollectionCard> {
  const res = await fetch("/api/collection", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scryfallId: input.scryfallId,
      name: input.name,
      quantity: input.quantity ?? 1,
      foil: input.foil ?? false,
      condition: input.condition ?? null,
      price: input.price ?? null,
      imageUri: input.imageUri ?? "",
    }),
  });
  if (!res.ok) throw new Error(`Collection add failed (${res.status})`);
  const card: CollectionCard = await res.json();
  return {
    ...card,
    createdAt: new Date(card.createdAt),
    acquiredAt: card.acquiredAt ? new Date(card.acquiredAt) : null,
  };
}

/**
 * Files a saved row under its own printing and finish.
 *
 * @param maps - current collection maps
 * @param card - the row the server returned
 * @returns the map the row belongs to, with the row in it
 */
export function withCollectionCard(
  maps: CollectionMaps,
  card: CollectionCard
): Partial<CollectionMaps> {
  if (card.foil) {
    return {
      collectionCardsFoil: {
        ...maps.collectionCardsFoil,
        [card.scryfallId]: card,
      },
    };
  }
  return {
    collectionCards: { ...maps.collectionCards, [card.scryfallId]: card },
  };
}
