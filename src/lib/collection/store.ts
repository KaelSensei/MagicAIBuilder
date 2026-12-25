"use client";
// Zustand collection store — tracks cards owned in the physical collection
import { create } from "zustand";
import { forEachSequential } from "@/lib/async/sequential";
import type {
  AddToCollectionInput,
  CardCondition,
  CollectionCard,
  CollectionQuantityOutcome,
  CollectionWriteOutcome,
} from "./types";
import { logger } from "@/lib/logger";
import { postCollectionCard, withCollectionCard } from "./card-add";
import { indexCollectionCards } from "./parse";
import { applyCollectionPatchResult, patchCollectionCard } from "./card-patch";
import { updateCollectionQuantity } from "./quantity-update";
import { CollectionRefusal, isSessionEnded } from "./request-refusal";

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

/**
 * Runs one write and keeps `isSyncing` true until it settles.
 *
 * @param setState - hands the store its new `isSyncing`, and `sessionEnded` once the write is answered
 * @param action - the action's name, for the log
 * @param write - sends the write and applies its answer; it throws when nothing was saved
 * @returns whether the write was saved; a failure is logged, never thrown
 */
async function runWrite(
  setState: (
    state: Partial<Pick<CollectionStore, "isSyncing" | "sessionEnded">>
  ) => void,
  action: string,
  write: () => Promise<void>
): Promise<CollectionWriteOutcome> {
  const key = newWriteKey();
  setState(startWrite(key));
  try {
    await write();
    setState({ sessionEnded: false });
    return "saved";
  } catch (err) {
    logger.error("Unexpected error", action, err);
    setState({ sessionEnded: isSessionEnded(err) });
    return "failed";
  } finally {
    setState(settleWrite(key));
  }
}

export interface CollectionStore {
  // State
  collectionCards: Record<string, CollectionCard>; // keyed by scryfallId (non-foil)
  collectionCardsFoil: Record<string, CollectionCard>; // keyed by scryfallId (foil)
  isLoading: boolean;
  loadError: boolean;
  /** Whether the server's last answer was that the session has ended: signing in helps, trying again does not. */
  sessionEnded: boolean;
  isSyncing: boolean;

  // Helpers
  getByScryfall: (scryfallId: string) => { normal: CollectionCard | null; foil: CollectionCard | null };
  getTotalOwned: (scryfallId: string) => number;

  // Actions
  /** Hydrate from the sign-in bootstrap payload, which the app providers hand over so no page fetches the collection a second time. */
  hydrateCollection: (rawCards: readonly unknown[]) => void;
  loadCollection: () => Promise<void>;
  // Every write resolves with its outcome and never rejects. A failed one
  // leaves the last confirmed state, and its caller tells the player.
  addToCollection: (input: AddToCollectionInput) => Promise<CollectionWriteOutcome>;
  /**
   * Adds the cards one after the other. A failure does not stop the next ones,
   * unless the session has ended: no later add could be saved.
   *
   * @returns the cards that were not saved, in their order
   */
  bulkAddToCollection: (inputs: readonly AddToCollectionInput[]) => Promise<readonly AddToCollectionInput[]>;
  /** Removes a row; one the server no longer holds counts as removed. */
  removeFromCollection: (id: string) => Promise<CollectionWriteOutcome>;
  /** Shows the new quantity at once; a failed save rolls it back, and 0 removes the row. */
  updateQuantity: (id: string, quantity: number) => Promise<CollectionQuantityOutcome>;
  /** Saves a condition, then shows the row the server returns. */
  updateCondition: (id: string, condition: CardCondition | null) => Promise<CollectionWriteOutcome>;
  /** Moves a row to another printing; onto an owned printing, the two rows merge. */
  swapPrinting: (id: string, next: { scryfallId: string; name: string; imageUri: string; price: number | null }) => Promise<CollectionWriteOutcome>;
}

export const useCollectionStore = create<CollectionStore>()((set, get) => ({
  collectionCards: {},
  collectionCardsFoil: {},
  isLoading: false,
  loadError: false,
  sessionEnded: false,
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
    set({ ...indexCollectionCards(rawCards), isLoading: false, loadError: false, sessionEnded: false });
  },

  loadCollection: async () => {
    const version = ++collectionLoadVersion;
    set({ isLoading: true, loadError: false, sessionEnded: false });
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch("/api/collection", { signal: controller.signal });
      if (version !== collectionLoadVersion) return;
      if (!res.ok) throw new CollectionRefusal("Collection load", res.status);
      const payload: unknown = await res.json();
      if (!Array.isArray(payload)) throw new Error("Invalid collection payload");

      if (version !== collectionLoadVersion) return;
      set(indexCollectionCards(payload));
    } catch (err) {
      if (version !== collectionLoadVersion) return;
      logger.error("Unexpected error", "loadCollection", err);
      set({ loadError: true, sessionEnded: isSessionEnded(err) });
    } finally {
      clearTimeout(timeoutId);
      if (version === collectionLoadVersion) set({ isLoading: false });
    }
  },

  addToCollection: (input: AddToCollectionInput) =>
    runWrite(set, "addToCollection", async () => {
      const card = await postCollectionCard(input);
      set((state) => withCollectionCard(state, card));
    }),

  bulkAddToCollection: async (inputs: readonly AddToCollectionInput[]) => {
    const notSaved: AddToCollectionInput[] = [];
    if (inputs.length === 0) return notSaved;
    let signedOut = false;
    // One write for the whole run: `isSyncing` must not fall between two cards.
    await whileCollectionSyncs(() =>
      forEachSequential(inputs, async (input) => {
        if (!signedOut && (await get().addToCollection(input)) === "saved") {
          return;
        }
        signedOut = get().sessionEnded;
        notSaved.push(input);
      })
    );
    return notSaved;
  },

  removeFromCollection: (id: string) =>
    runWrite(set, "removeFromCollection", async () => {
      const res = await fetch(`/api/collection/${id}`, { method: "DELETE" });
      // 404: the row is already gone, removed in another tab or by a request
      // whose answer was lost. Refusing it would make every retry fail.
      if (!res.ok && res.status !== 404)
        throw new CollectionRefusal("Collection removal", res.status);
      set((state) => applyCollectionPatchResult(state, id, { kind: "deleted" }));
    }),

  updateQuantity: (id: string, quantity: number) => {
    // One key per row: `updateCollectionQuantity` chains a row's edits and
    // reports the chain settled once, after its last edit.
    const write = `quantity:${id}`;
    return updateCollectionQuantity(id, quantity, {
      getState: get,
      setState: (update) => set((state) => update(state)),
      setSyncing: (isSyncing) =>
        set(isSyncing ? startWrite(write) : settleWrite(write)),
      onAnswered: (error) => set({ sessionEnded: isSessionEnded(error) }),
    });
  },

  updateCondition: (id: string, condition: CardCondition | null) =>
    runWrite(set, "updateCondition", async () => {
      const result = await patchCollectionCard(id, { condition });
      set((state) => applyCollectionPatchResult(state, id, result));
    }),

  swapPrinting: (id: string, next: { scryfallId: string; name: string; imageUri: string; price: number | null }) =>
    runWrite(set, "swapPrinting", async () => {
      const result = await patchCollectionCard(id, {
        scryfallId: next.scryfallId,
        name: next.name,
        imageUri: next.imageUri,
        price: next.price,
      });
      // A swap onto a printing the user already owns merges the two rows; the
      // surviving row has another id, which the result carries.
      set((state) => applyCollectionPatchResult(state, id, result));
    }),
}));

/**
 * Runs a collection write this store does not send itself, such as a file
 * import, and keeps `isSyncing` true until it settles.
 *
 * @param write - sends the write and hands the stored rows to the store
 * @returns what `write` resolves to, or its rejection
 */
export async function whileCollectionSyncs<Result>(
  write: () => Promise<Result>
): Promise<Result> {
  const key = newWriteKey();
  useCollectionStore.setState(startWrite(key));
  try {
    return await write();
  } finally {
    useCollectionStore.setState(settleWrite(key));
  }
}

// `isSyncing` false means no write is in flight. A store reset sets it false
// (`getInitialState()`, a test's setup), so the writes the set still held are
// forgotten with it: a write that never settled cannot keep the flag up.
useCollectionStore.subscribe(({ isSyncing }) => {
  if (!isSyncing) writesInFlight.clear();
});
