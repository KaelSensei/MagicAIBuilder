/**
 * What every `GiftSettingsStore` must do, as cases any adapter's test file runs (ADR 0005).
 *
 * @module collection/wanted/gifts/testing/gift-settings-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type { GiftSettingsStore } from "@/lib/collection/wanted/gifts/gift-settings-store";

/** A store under test, with a way to fill it. */
export interface GiftSettingsStoreHarness {
  readonly store: GiftSettingsStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
}

/** One promise of the port. */
export interface GiftSettingsStoreCase {
  readonly name: string;
  readonly run: (harness: GiftSettingsStoreHarness) => Promise<void>;
}

/** The cases every adapter runs. */
export const GIFT_SETTINGS_STORE_CASES: readonly GiftSettingsStoreCase[] = [
  {
    name: "shares nothing for a player who chose nothing",
    run: async ({ store, seedAccount }) => {
      expect(await store.find(await seedAccount())).toEqual({
        token: null,
        showPrices: true,
      });
      expect(await store.behind(randomUUID())).toBeNull();
    },
  },
  {
    name: "opens the owner's list, and no other, under the token",
    run: async ({ store, seedAccount }) => {
      const [ana, ben] = [await seedAccount(), await seedAccount()];
      const [hers, his] = [randomUUID(), randomUUID()];
      await store.open(ana, hers);
      await store.open(ben, his);

      expect(await store.find(ana)).toEqual({ token: hers, showPrices: true });
      expect(await store.behind(hers)).toEqual({
        ownerId: ana,
        showPrices: true,
      });
      expect(await store.behind(his)).toMatchObject({ ownerId: ben });
    },
  },
  {
    name: "keeps the token of a link that is on, however often and at once it is turned on",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const tokens = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
      await Promise.all(tokens.map((token) => store.open(ana, token)));
      const { token } = await store.find(ana);
      expect(tokens).toContain(token);

      await store.open(ana, randomUUID());
      expect(await store.find(ana)).toMatchObject({ token });
    },
  },
  {
    name: "replaces a token, once",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [old, next, late] = [randomUUID(), randomUUID(), randomUUID()];
      await store.open(ana, old);

      await store.replace(ana, { current: old, next });
      await store.replace(ana, { current: old, next: late });

      expect(await store.find(ana)).toMatchObject({ token: next });
      expect(await store.behind(old)).toBeNull();
      expect(await store.behind(late)).toBeNull();
    },
  },
  {
    name: "does not replace somebody else's token",
    run: async ({ store, seedAccount }) => {
      const [ana, ben] = [await seedAccount(), await seedAccount()];
      const hers = randomUUID();
      await store.open(ana, hers);
      await store.replace(ben, { current: hers, next: randomUUID() });
      expect(await store.behind(hers)).toMatchObject({ ownerId: ana });
    },
  },
  {
    name: "turns the link off, for its owner alone, and forgets the token",
    run: async ({ store, seedAccount }) => {
      const [ana, ben] = [await seedAccount(), await seedAccount()];
      const [hers, his] = [randomUUID(), randomUUID()];
      await store.open(ana, hers);
      await store.open(ben, his);

      await store.close(ana);
      await store.close(ana);

      expect(await store.find(ana)).toMatchObject({ token: null });
      expect(await store.behind(hers)).toBeNull();
      expect(await store.behind(his)).toMatchObject({ ownerId: ben });

      const again = randomUUID();
      await store.open(ana, again);
      expect(await store.behind(again)).toMatchObject({ ownerId: ana });
      expect(await store.behind(hers)).toBeNull();
    },
  },
  {
    name: "turning off a link that was never on changes nothing",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      await store.close(ana);
      expect(await store.find(ana)).toEqual({ token: null, showPrices: true });
    },
  },
  {
    name: "keeps the choice of prices, before a link and through its changes",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [first, second] = [randomUUID(), randomUUID()];
      await store.setShowPrices(ana, false);
      expect(await store.find(ana)).toEqual({ token: null, showPrices: false });

      await store.open(ana, first);
      expect(await store.behind(first)).toMatchObject({ showPrices: false });
      await store.replace(ana, { current: first, next: second });
      expect(await store.find(ana)).toEqual({
        token: second,
        showPrices: false,
      });

      await store.setShowPrices(ana, true);
      expect(await store.behind(second)).toMatchObject({ showPrices: true });
    },
  },
  {
    name: "clears the reservations without a word, and without touching the link",
    run: async ({ store, seedAccount }) => {
      const [ana, ben] = [await seedAccount(), await seedAccount()];
      const hers = randomUUID();
      await store.open(ana, hers);
      const before = await store.find(ana);

      expect(await store.clearReservations(ana, new Date())).toBeUndefined();
      expect(await store.clearReservations(ben, new Date())).toBeUndefined();

      expect(await store.find(ana)).toEqual(before);
      expect(await store.behind(hers)).toMatchObject({ ownerId: ana });
      expect(await store.find(ben)).toEqual({ token: null, showPrices: true });
    },
  },
];
