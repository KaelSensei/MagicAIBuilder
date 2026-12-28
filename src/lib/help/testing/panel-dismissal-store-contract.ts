/**
 * What every `PanelDismissalStore` must do, as cases any adapter's test file runs.
 *
 * @module help/testing/panel-dismissal-store-contract
 */
import { expect } from "vitest";
import type { PanelDismissalStore } from "@/lib/help/panel-dismissal-store";

/** A store under test, with a way to fill it. */
export interface PanelDismissalStoreHarness {
  readonly store: PanelDismissalStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
}

/** One promise of the port. */
export interface PanelDismissalStoreCase {
  readonly name: string;
  readonly run: (harness: PanelDismissalStoreHarness) => Promise<void>;
}

/** The cases every adapter runs. */
export const PANEL_DISMISSAL_STORE_CASES: readonly PanelDismissalStoreCase[] = [
  {
    name: "says that a new account dismissed nothing",
    run: async ({ store, seedAccount }) => {
      expect(await store.read(await seedAccount())).toEqual([]);
    },
  },
  {
    name: "keeps a dismissal, for that account and that panel alone",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const other = await seedAccount();

      expect(await store.dismiss(userId, "collection")).toBe(true);

      expect(await store.read(userId)).toEqual(["collection"]);
      expect(await store.read(other)).toEqual([]);
    },
  },
  {
    name: "loses none of the dismissals two tabs send together, nor counts one twice",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();

      await Promise.all([
        store.dismiss(userId, "collection"),
        store.dismiss(userId, "api-keys"),
        store.dismiss(userId, "collection"),
      ]);

      expect((await store.read(userId))?.toSorted()).toEqual([
        "api-keys",
        "collection",
      ]);
    },
  },
  {
    name: "shows every panel again, for that account alone, as often as asked",
    run: async ({ store, seedAccount }) => {
      const userId = await seedAccount();
      const other = await seedAccount();
      await store.dismiss(userId, "collection");
      await store.dismiss(userId, "api-keys");
      await store.dismiss(other, "collection");

      expect(await store.showAgain(userId)).toBe(true);
      expect(await store.showAgain(userId)).toBe(true);

      expect(await store.read(userId)).toEqual([]);
      expect(await store.read(other)).toEqual(["collection"]);
    },
  },
  {
    name: "forgets a deleted account",
    run: async ({ store, seedAccount, deleteAccount }) => {
      const userId = await seedAccount();
      await store.dismiss(userId, "collection");

      await deleteAccount(userId);

      expect(await store.read(userId)).toEqual([]);
    },
  },
];
