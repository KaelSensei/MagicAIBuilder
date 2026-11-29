"use client";

/**
 * The player's commitment index in the browser (I-16 slice 6).
 *
 * Collection context, client. A load of `GET /api/collection/commitments`
 * fills it; deck rows and search results read it.
 *
 * - It follows the player's edits. Once something has asked for the index, it
 *   reads it again when the deck store or the collection store has no write
 *   left in flight, that is when their `isSyncing` falls back to false.
 *   Every deck write and every collection write raises that flag, so one rule
 *   covers them all, including an add to another deck and a snapshot restore:
 *   both end with a deck read through the deck store. A plain deck read ends
 *   the same way. The counts on screen stay until the new ones arrive.
 * - It reads once per burst of edits, not once per edit. The read waits for
 *   the next task and is not sent if a write has started by then, so an
 *   import, which saves its cards one after another, asks once after its last
 *   card. One read is in flight at most: the edits saved during it ask for
 *   one more read after it, however many they are.
 * - A failed load empties it, so the line stays absent instead of showing a
 *   made-up zero or an outdated count. It is not asked again before the wait
 *   of `commitmentRetryDelay` has passed; after that, the next row that mounts,
 *   or the next edit, asks again.
 *
 * @module collection/copy-commitment-store
 */
import { create, type StateCreator } from "zustand";
import { useDeckStore } from "@/lib/deck/store";
import type { PrintingCommitment } from "./commitment-index";
import { commitmentRetryDelay } from "./commitment-retry";
import { readCommitmentPrintings } from "./read-commitment-printings";
import { useCollectionStore } from "./store";

const COMMITMENTS_URL = "/api/collection/commitments";

/** How far the index load has got. */
export type CopyCommitmentStatus = "idle" | "loading" | "ready" | "unavailable";

/** The index, how far its load has got, and the actions that read it. */
export interface CopyCommitmentStore {
  readonly status: CopyCommitmentStatus;
  readonly byId: ReadonlyMap<string, PrintingCommitment>;
  /** Failed loads since the last one that succeeded. */
  readonly failures: number;
  /** When a failed load may be tried again, in ms since the epoch; 0 after a load that succeeded. */
  readonly retryAt: number;
  /**
   * Loads the index, unless it is loading, loaded, or waiting after a failure.
   *
   * @returns a promise settled once the load this call sent, if any, is settled
   */
  readonly load: () => Promise<void>;
  /**
   * Reads the index again, because a write may have changed it. Does nothing
   * before the first load, or while it waits after a failure. During a read,
   * it asks for one more read after it instead of sending a second one.
   *
   * @returns a promise settled once the read this call sent, and the one more
   *   read asked for during it, are settled; at once when it sent none
   */
  readonly invalidate: () => Promise<void>;
}

/** The store's data, without its actions. */
type IndexState = Pick<
  CopyCommitmentStore,
  "status" | "byId" | "failures" | "retryAt"
>;

/** A store whose `isSyncing` is true while one of its writes is in flight. */
interface WriteSource {
  readonly subscribe: (
    listener: (
      state: { readonly isSyncing: boolean },
      previous: { readonly isSyncing: boolean }
    ) => void
  ) => unknown;
}

/** Number of the newest read of the index; an answer from before a store reset is dropped. */
let latestRead = 0;
/** Whether the index follows the deck and collection writes yet. */
let followingWrites = false;
/** Whether an edit saved during the read in flight asked for one more read after it. */
let rereadAsked = false;
/** The check, on the next task, of whether the writes are still settled; undefined when none is due. */
let quietCheck: ReturnType<typeof setTimeout> | undefined;

/** Whether the deck store or the collection store has a write in flight. */
function isWriting(): boolean {
  return (
    useDeckStore.getState().isSyncing || useCollectionStore.getState().isSyncing
  );
}

/** @returns the printings the route answered, or null when the read failed or the body is not the index */
async function fetchPrintings(): Promise<readonly PrintingCommitment[] | null> {
  try {
    const response = await fetch(COMMITMENTS_URL);
    if (!response.ok) return null;
    return readCommitmentPrintings(await response.json());
  } catch {
    return null;
  }
}

function loaded(printings: readonly PrintingCommitment[]): IndexState {
  return {
    status: "ready",
    byId: new Map(printings.map((printing) => [printing.scryfallId, printing])),
    failures: 0,
    retryAt: 0,
  };
}

function failed(failuresBefore: number): IndexState {
  const failures = failuresBefore + 1;
  return {
    status: "unavailable",
    byId: new Map(),
    failures,
    retryAt: Date.now() + commitmentRetryDelay(failures),
  };
}

function isWaitingAfterFailure({ status, retryAt }: IndexState): boolean {
  return status === "unavailable" && Date.now() < retryAt;
}

/** Calls `onSettled` each time `source`'s writes have all settled: `isSyncing` went from true to false. */
function whenWritesSettle(source: WriteSource, onSettled: () => void): void {
  source.subscribe((state, previous) => {
    if (previous.isSyncing && !state.isSyncing) onSettled();
  });
}

/** The store's data, and the actions that read the index into it. */
const commitmentStore: StateCreator<CopyCommitmentStore> = (set, get) => {
  async function read(): Promise<void> {
    const thisRead = ++latestRead;
    set({ status: "loading" });
    const printings = await fetchPrintings();
    if (thisRead !== latestRead) return;
    set(printings === null ? failed(get().failures) : loaded(printings));
    await readAgainIfAsked();
  }

  /** Sends the one read that the edits saved during the last read asked for. */
  async function readAgainIfAsked(): Promise<void> {
    if (!rereadAsked) return;
    rereadAsked = false;
    await get().invalidate();
  }

  /**
   * Reads the index again on the next task, unless a write has started by
   * then: an import saves its cards one after another and starts the next one
   * in the same task, so it asks for one read, once its last card is saved.
   */
  function rereadOnceSettled(): void {
    if (quietCheck !== undefined) return;
    quietCheck = setTimeout(() => {
      quietCheck = undefined;
      if (!isWriting()) void get().invalidate();
    }, 0);
  }

  function followWrites(): void {
    if (followingWrites) return;
    followingWrites = true;
    whenWritesSettle(useDeckStore, rereadOnceSettled);
    whenWritesSettle(useCollectionStore, rereadOnceSettled);
  }

  return {
    status: "idle",
    byId: new Map(),
    failures: 0,
    retryAt: 0,
    load() {
      followWrites();
      const state = get();
      const held = state.status === "loading" || state.status === "ready";
      if (held || isWaitingAfterFailure(state)) return Promise.resolve();
      return read();
    },
    invalidate() {
      const state = get();
      if (state.status === "loading") {
        rereadAsked = true;
        return Promise.resolve();
      }
      const unread = state.status === "idle";
      if (unread || isWaitingAfterFailure(state)) return Promise.resolve();
      return read();
    },
  };
};

/**
 * The commitment index for the signed-in player, keyed by Scryfall id.
 */
export const useCopyCommitmentStore = create(commitmentStore);
