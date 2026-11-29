"use client";

/**
 * The player's commitment index in the browser (I-16 slice 6).
 *
 * One load of `GET /api/collection/commitments` fills it. Deck rows and
 * search results read it. A failed load leaves the map empty, so the line
 * stays absent instead of showing a made-up zero.
 *
 * @module collection/copy-commitment-store
 */
import { create } from "zustand";
import type { PrintingCommitment } from "./commitment-index";
import { readCommitmentPrintings } from "./read-commitment-printings";

/** How far the index load has got. */
export type CopyCommitmentStatus = "idle" | "loading" | "ready" | "unavailable";

/** The index and the action that loads it. */
export interface CopyCommitmentStore {
  readonly status: CopyCommitmentStatus;
  readonly byId: ReadonlyMap<string, PrintingCommitment>;
  /** Loads the index once. A later call does nothing while a load is in flight or ready. */
  readonly load: (fetchImpl?: typeof fetch) => Promise<void>;
}

/**
 * The commitment index for the signed-in player, keyed by Scryfall id.
 */
export const useCopyCommitmentStore = create<CopyCommitmentStore>((set, get) => ({
  status: "idle",
  byId: new Map(),
  async load(fetchImpl = fetch) {
    const status = get().status;
    if (status === "loading" || status === "ready") return;
    set({ status: "loading" });
    try {
      const response = await fetchImpl("/api/collection/commitments");
      if (!response.ok) {
        set({ status: "unavailable", byId: new Map() });
        return;
      }
      const printings = readCommitmentPrintings(await response.json());
      if (printings === null) {
        set({ status: "unavailable", byId: new Map() });
        return;
      }
      set({
        status: "ready",
        byId: new Map(printings.map((printing) => [printing.scryfallId, printing])),
      });
    } catch {
      set({ status: "unavailable", byId: new Map() });
    }
  },
}));
