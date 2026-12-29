/**
 * What every `GiftItems` must do, as cases any adapter's test file runs (ADR 0005).
 *
 * @module collection/wanted/gifts/testing/gift-items-contract
 */
import { expect } from "vitest";
import type { GiftItems } from "@/lib/collection/wanted/gifts/gift-items";
import { aWish } from "@/lib/collection/wanted/testing/wanted-item-store-contract";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";

/** The reader under test, over the lists `store` fills. */
export interface GiftItemsHarness {
  readonly gifts: GiftItems;
  readonly store: WantedItemStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
}

/** One promise of the port. */
export interface GiftItemsCase {
  readonly name: string;
  readonly run: (harness: GiftItemsHarness) => Promise<void>;
}

const ALL = { skip: 0, take: 50 } as const;

/** The cases every adapter runs. */
export const GIFT_ITEMS_CASES: readonly GiftItemsCase[] = [
  {
    name: "finds nothing on an empty list",
    run: async ({ gifts, seedAccount }) => {
      const ana = await seedAccount();
      expect(await gifts.counts(ana)).toEqual({ high: 0, normal: 0, low: 0 });
      expect(await gifts.read(ana, { priority: "high", ...ALL })).toEqual([]);
    },
  },
  {
    name: "gives the items open to gifts of one priority, in the owner's order, a part at a time",
    run: async ({ gifts, store, seedAccount }) => {
      const [ana, ben] = [await seedAccount(), await seedAccount()];
      await store.addAll(ana, [
        aWish("A", { priority: "high" }),
        aWish("B"),
        aWish("Kept to herself", { forGifts: false }),
        aWish("C"),
        aWish("D", { priority: "low" }),
        aWish("E"),
      ]);
      await store.addAll(ben, [aWish("His")]);
      const names = async (slice: Parameters<GiftItems["read"]>[1]) =>
        (await gifts.read(ana, slice)).map(({ cardName }) => cardName);

      expect(await gifts.counts(ana)).toEqual({ high: 1, normal: 3, low: 1 });
      expect(await names({ priority: "high", ...ALL })).toEqual(["A"]);
      expect(await names({ priority: "normal", ...ALL })).toEqual([
        "B",
        "C",
        "E",
      ]);
      expect(await names({ priority: "normal", skip: 1, take: 1 })).toEqual([
        "C",
      ]);
      expect(await names({ priority: "low", ...ALL })).toEqual(["D"]);
    },
  },
];
