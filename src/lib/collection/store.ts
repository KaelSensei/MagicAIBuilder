"use client";
// Zustand collection store — tracks cards owned in the physical collection
import { create } from "zustand";
import { forEachSequential } from "@/lib/async/sequential";
import type { CollectionCard, AddToCollectionInput, CardCondition } from "./types";
import { logger } from "@/lib/logger";
import { indexCollectionCards } from "./parse";
import { applyCollectionPatchResult, patchCollectionCard } from "./card-patch";
import { updateCollectionQuantity } from "./quantity-update";

/** Newest `loadCollection` call. An older response must not replace it. */
let collectionLoadVersion = 0;

/**
 * Collection writes in flight, by key. `isSyncing` stays true until the last
 * one settles, so the first of two overlapping writes to end does not report
 * the collection saved; the commitment index reads again on that signal.
 * Emptied whenever `isSyncing` falls, a store reset included.
 */
const writesInFlight = new Set<string>();
/** Count behind each write's own key. */
let writesStarted = 0;

/** @returns a key no other write holds */
function newWriteKey(): string {
  writesStarted += 1;
  return `write-${writesStarted}`;
}

/** Marks the write `key` in flight. @returns the store's new `isSyncing` */
function startWrite(key: string): { readonly isSyncing: boolean } {
  writesInFlight.add(key);
  return { isSyncing: true };
}

/** Marks the write `key` settled. @returns the store's new `isSyncing`: true while another write is in flight */
function settleWrite(key: string): { readonly isSyncing: boolean } {
  writesInFlight.delete(key);
  return { isSyncing: writesInFlight.size > 0 };
}

export interface CollectionStore {
  // State
  collectionCards: Record<string, CollectionCard>; // keyed by scryfallId (non-foil)
  collectionCardsFoil: Record<string, CollectionCard>; // keyed by scryfallId (foil)
  isLoading: boolean;
  loadError: boolean;
  isSyncing: boolean;

  // Helpers
  getByScryfall: (scryfallId: string) => { normal: CollectionCard | null; foil: CollectionCard | null };
  getTotalOwned: (scryfallId: string) => number;

  // Actions
  /** Hydrate from the sign-in bootstrap payload, which the app providers hand over so no page fetches the collection a second time. */
  hydrateCollection: (rawCards: readonly unknown[]) => void;
  loadCollection: () => Promise<void>;
  addToCollection: (input: AddToCollectionInput) => Promise<void>;
  bulkAddToCollection: (inputs: readonly AddToCollectionInput[]) => Promise<void>;
  removeFromCollection: (id: string) => Promise<void>;
  /** Shows the new quantity at once; a failed save rolls it back, and 0 removes the row. */
  updateQuantity: (id: string, quantity: number) => Promise<void>;
  /** Saves a condition, then shows the row the server returns. */
  updateCondition: (id: string, condition: CardCondition | null) => Promise<void>;
  /** Moves a row to another printing; onto an owned printing, the two rows merge. */
  swapPrinting: (id: string, next: { scryfallId: string; name: string; imageUri: string; price: number | null }) => Promise<void>;
}

export const useCollectionStore = create<CollectionStore>()((set, get) => ({
  collectionCards: {},
  collectionCardsFoil: {},
  isLoading: false,
  loadError: false,
  isSyncing: false,

  getByScryfall: (scryfallId: string) => {
    const { collectionCards, collectionCardsFoil } = get();
    return {
      normal: collectionCards[scryfallId] ?? null,
      foil: collectionCardsFoil[scryfallId] ?? null,
    };
  },

  getTotalOwned: (scryfallId: string) => {
    const { collectionCards, collectionCardsFoil } = get();
    const normal = collectionCards[scryfallId]?.quantity ?? 0;
    const foil = collectionCardsFoil[scryfallId]?.quantity ?? 0;
    return normal + foil;
  },

  hydrateCollection: (rawCards: readonly unknown[]) => {
    set({ ...indexCollectionCards(rawCards), isLoading: false, loadError: false });
  },

  loadCollection: async () => {
    const version = ++collectionLoadVersion;
    set({ isLoading: true, loadError: false });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch("/api/collection", { signal: controller.signal });
      if (version !== collectionLoadVersion) return;
      if (!res.ok) throw new Error("Failed to load collection");
      const payload: unknown = await res.json();
      if (!Array.isArray(payload)) throw new Error("Invalid collection payload");

      if (version !== collectionLoadVersion) return;
      set(indexCollectionCards(payload));
    } catch (err) {
      if (version !== collectionLoadVersion) return;
      logger.error("Unexpected error", "loadCollection", err);
      set({ loadError: true });
    } finally {
      clearTimeout(timeoutId);
      if (version === collectionLoadVersion) set({ isLoading: false });
    }
  },

  addToCollection: async (input: AddToCollectionInput) => {
    const write = newWriteKey();
    set(startWrite(write));
    try {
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
      if (!res.ok) throw new Error("Failed to add to collection");
      const card: CollectionCard = await res.json();
      const hydrated: CollectionCard = {
        ...card,
        createdAt: new Date(card.createdAt),
        acquiredAt: card.acquiredAt ? new Date(card.acquiredAt) : null,
      };

      set((state) => {
        if (hydrated.foil) {
          return { collectionCardsFoil: { ...state.collectionCardsFoil, [hydrated.scryfallId]: hydrated } };
        }
        return { collectionCards: { ...state.collectionCards, [hydrated.scryfallId]: hydrated } };
      });
    } catch (err) {
      logger.error("Unexpected error", "addToCollection", err);
    } finally {
      set(settleWrite(write));
    }
  },

  bulkAddToCollection: async (inputs: readonly AddToCollectionInput[]) => {
    if (inputs.length === 0) return;
    const write = newWriteKey();
    set(startWrite(write));
    try {
      await forEachSequential(inputs, async (input) => {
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
        if (!res.ok) return;
        const card: CollectionCard = await res.json();
        const hydrated: CollectionCard = {
          ...card,
          createdAt: new Date(card.createdAt),
          acquiredAt: card.acquiredAt ? new Date(card.acquiredAt) : null,
        };

        set((state) => {
          if (hydrated.foil) {
            return { collectionCardsFoil: { ...state.collectionCardsFoil, [hydrated.scryfallId]: hydrated } };
          }
          return { collectionCards: { ...state.collectionCards, [hydrated.scryfallId]: hydrated } };
        });
      });
    } catch (err) {
      logger.error("Unexpected error", "bulkAddToCollection", err);
    } finally {
      set(settleWrite(write));
    }
  },

  removeFromCollection: async (id: string) => {
    const write = newWriteKey();
    set(startWrite(write));
    try {
      const res = await fetch(`/api/collection/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to remove from collection");

      // Remove from both maps
      set((state) => {
        const collectionCards = { ...state.collectionCards };
        const collectionCardsFoil = { ...state.collectionCardsFoil };

        for (const [key, card] of Object.entries(collectionCards)) {
          if (card.id === id) delete collectionCards[key];
        }
        for (const [key, card] of Object.entries(collectionCardsFoil)) {
          if (card.id === id) delete collectionCardsFoil[key];
        }

        return { collectionCards, collectionCardsFoil };
      });
    } catch (err) {
      logger.error("Unexpected error", "removeFromCollection", err);
    } finally {
      set(settleWrite(write));
    }
  },

  updateQuantity: async (id: string, quantity: number) => {
    // One key per row: `updateCollectionQuantity` chains a row's edits and
    // reports the chain settled once, after its last edit.
    const write = `quantity:${id}`;
    await updateCollectionQuantity(id, quantity, {
      getState: get,
      setState: (update) => set((state) => update(state)),
      setSyncing: (isSyncing) =>
        set(isSyncing ? startWrite(write) : settleWrite(write)),
    });
  },

  updateCondition: async (id: string, condition: CardCondition | null) => {
    const write = newWriteKey();
    set(startWrite(write));
    try {
      const result = await patchCollectionCard(id, { condition });
      set((state) => applyCollectionPatchResult(state, id, result));
    } catch (err) {
      logger.error("Unexpected error", "updateCondition", err);
    } finally {
      set(settleWrite(write));
    }
  },

  swapPrinting: async (id: string, next: { scryfallId: string; name: string; imageUri: string; price: number | null }) => {
    const write = newWriteKey();
    set(startWrite(write));
    try {
      const result = await patchCollectionCard(id, {
        scryfallId: next.scryfallId,
        name: next.name,
        imageUri: next.imageUri,
        price: next.price,
      });
      // A swap onto a printing the user already owns merges the two rows; the
      // surviving row has another id, which the result carries.
      set((state) => applyCollectionPatchResult(state, id, result));
    } catch (err) {
      logger.error("Unexpected error", "swapPrinting", err);
    } finally {
      set(settleWrite(write));
    }
  },
}));

// `isSyncing` false means no write is in flight. A store reset sets it false
// (`getInitialState()`, a test's setup), so the writes the set still held are
// forgotten with it: a write that never settled cannot keep the flag up.
useCollectionStore.subscribe(({ isSyncing }) => {
  if (!isSyncing) writesInFlight.clear();
});
