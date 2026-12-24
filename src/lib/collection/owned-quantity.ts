/**
 * Fine-grained reads of the collection store for components that show one
 * card's ownership.
 *
 * Collection context, browser side. Each hook selects a number or a boolean,
 * so a component re-renders exactly when that value changes. Selecting the
 * store's `getTotalOwned` helper instead hands back the same function on every
 * update, and the component keeps the count it read on its first render.
 *
 * @module collection/owned-quantity
 */
import type { MissingCopies } from "@/lib/deck/sort";
import { deckCardOwnership } from "./deck-card-ownership";
import { useCollectionStore, type CollectionStore } from "./store";

type OwnedCards = Pick<
  CollectionStore,
  "collectionCards" | "collectionCardsFoil"
>;

/** Copies of one printing, foil and non-foil together. */
function ownedCopies(
  { collectionCards, collectionCardsFoil }: OwnedCards,
  scryfallId: string
): number {
  return (
    (collectionCards[scryfallId]?.quantity ?? 0) +
    (collectionCardsFoil[scryfallId]?.quantity ?? 0)
  );
}

/**
 * Live count of one printing in the player's collection, foil and non-foil
 * copies together. 0 for a guest and until the collection has loaded.
 */
export function useOwnedQuantity(scryfallId: string): number {
  return useCollectionStore((state) => ownedCopies(state, scryfallId));
}

/**
 * How many copies of each deck card the collection lacks, as the Buy badge
 * counts them, for the deck's "ownership" sort.
 *
 * @param isAsked - whether the caller sorts by it; until then it hears of no
 *   change of the collection
 */
export function useMissingCopies(isAsked: boolean): MissingCopies | undefined {
  const collectionCards = useCollectionStore((state) =>
    isAsked ? state.collectionCards : null
  );
  const collectionCardsFoil = useCollectionStore((state) =>
    isAsked ? state.collectionCardsFoil : null
  );
  if (!collectionCards || !collectionCardsFoil) return undefined;
  return (card) => {
    const ownership = deckCardOwnership(
      card,
      ownedCopies(
        { collectionCards, collectionCardsFoil },
        card.scryfallId ?? card.id
      )
    );
    return ownership.kind === "buy" ? ownership.missingQuantity : 0;
  };
}

/**
 * Whether the player's collection holds any card. False for a guest, for a
 * player who has recorded nothing, and until the collection has loaded.
 */
export function useHasCollectionCards(): boolean {
  return useCollectionStore(
    (state) =>
      Object.keys(state.collectionCards).length > 0 ||
      Object.keys(state.collectionCardsFoil).length > 0
  );
}
