/**
 * Optimistic quantity edits for collection rows.
 *
 * The new quantity shows at once; the PATCH requests for one row run one at a
 * time, in the order the user made them. Only the newest request's answer is
 * applied, and only a failed newest request rolls the row back: to the last
 * quantity the server confirmed, not to an earlier edit it refused too, and
 * without touching the row's other fields, which other writes may have saved
 * meanwhile (I-06 AC-06-101).
 *
 * @module collection/quantity-update
 */

import { logger } from "@/lib/logger";
import {
  applyCollectionPatchResult,
  patchCollectionCard,
  type CollectionMaps,
  type CollectionPatchResult,
} from "./card-patch";
import type { CollectionCard, CollectionQuantityOutcome } from "./types";

type CollectionQuantityPatch = Partial<{
  readonly collectionCards: Record<string, CollectionCard>;
  readonly collectionCardsFoil: Record<string, CollectionCard>;
}>;

/** Dependencies supplied by the collection store. */
interface CollectionQuantityContext {
  readonly getState: () => CollectionMaps;
  readonly setState: (
    update: (state: CollectionMaps) => CollectionQuantityPatch
  ) => void;
  readonly setSyncing: (isSyncing: boolean) => void;
  /** Hears of each request's answer: what it threw, or `null` once saved. */
  readonly onAnswered: (error: unknown) => void;
}

type CollectionCardLocation =
  | {
      readonly kind: "normal";
      readonly scryfallId: string;
      readonly card: CollectionCard;
    }
  | {
      readonly kind: "foil";
      readonly scryfallId: string;
      readonly card: CollectionCard;
    }
  | null;

/** The edits of one row still in flight. */
interface QuantityChain {
  /** Settles with the newest edit. */
  newest: Promise<CollectionQuantityOutcome>;
  /** The last quantity the server is known to hold; null when it holds no such row. */
  confirmed: number | null;
}

const quantityChains = new Map<string, QuantityChain>();

/**
 * Finds a collection card and the map that owns it.
 *
 * @param state - Current collection quantity state.
 * @param id - Collection row identifier.
 * @returns The card location, or null when absent.
 */
function findCard(state: CollectionMaps, id: string): CollectionCardLocation {
  for (const [scryfallId, card] of Object.entries(state.collectionCards)) {
    if (card.id === id) return { kind: "normal", scryfallId, card };
  }
  for (const [scryfallId, card] of Object.entries(state.collectionCardsFoil)) {
    if (card.id === id) return { kind: "foil", scryfallId, card };
  }
  return null;
}

/**
 * Shows a quantity on a row, wherever the row is now: a printing swap may have
 * moved it since the edit was made.
 *
 * @param state - Current collection quantity state.
 * @param id - Collection row identifier.
 * @param quantity - Quantity to show; the row's other fields are kept.
 * @returns A minimal state patch for the owning map, empty when the row is gone.
 */
function quantityPatch(
  state: CollectionMaps,
  id: string,
  quantity: number
): CollectionQuantityPatch {
  const location = findCard(state, id);
  if (!location) return {};
  const card = { ...location.card, quantity };
  if (location.kind === "foil") {
    return {
      collectionCardsFoil: {
        ...state.collectionCardsFoil,
        [location.scryfallId]: card,
      },
    };
  }
  return {
    collectionCards: {
      ...state.collectionCards,
      [location.scryfallId]: card,
    },
  };
}

/**
 * Shows the last quantity the server confirmed after a refused edit.
 *
 * @returns The state to show; without the row when the server has deleted it.
 */
function rolledBack(
  state: CollectionMaps,
  id: string,
  confirmed: number | null
): CollectionQuantityPatch {
  return confirmed === null
    ? applyCollectionPatchResult(state, id, { kind: "deleted" })
    : quantityPatch(state, id, confirmed);
}

/** The quantity the server holds after an edit it answered with `result`; null once it deleted the row. */
function savedQuantity(result: CollectionPatchResult): number | null {
  return result.kind === "deleted" ? null : result.card.quantity;
}

/**
 * Optimistically updates a quantity and serializes persistence for that card.
 *
 * @param id - Collection row identifier.
 * @param quantity - Desired absolute quantity.
 * @param context - Store accessors used to read and update collection state.
 * @returns Whether this quantity was saved, once it has persisted or rolled
 *   back; `replaced` when a newer edit, or the row's removal, took its place.
 */
export async function updateCollectionQuantity(
  id: string,
  quantity: number,
  context: CollectionQuantityContext
): Promise<CollectionQuantityOutcome> {
  const chain: QuantityChain = quantityChains.get(id) ?? {
    newest: Promise.resolve("saved"),
    confirmed: findCard(context.getState(), id)?.card.quantity ?? null,
  };
  context.setSyncing(true);
  context.setState((state) => quantityPatch(state, id, quantity));

  const send = async (): Promise<CollectionQuantityOutcome> => {
    const isNewest = () => chain.newest === request;
    try {
      const result = await patchCollectionCard(id, { quantity });
      chain.confirmed = savedQuantity(result);
      context.onAnswered(null);
      if (!isNewest()) return "replaced";
      context.setState((state) =>
        applyCollectionPatchResult(state, id, result)
      );
      return "saved";
    } catch (error) {
      logger.error("Unexpected error", "updateQuantity", error);
      context.onAnswered(error);
      if (!isNewest() || !findCard(context.getState(), id)) return "replaced";
      context.setState((state) => rolledBack(state, id, chain.confirmed));
      return "failed";
    }
  };
  const request = chain.newest.then(send);
  chain.newest = request;
  quantityChains.set(id, chain);

  const outcome = await request;
  if (chain.newest === request) {
    quantityChains.delete(id);
    context.setSyncing(false);
  }
  return outcome;
}
