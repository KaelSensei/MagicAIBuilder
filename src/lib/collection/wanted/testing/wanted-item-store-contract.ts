/**
 * What every `WantedItemStore` must do, as cases any adapter's test file runs (ADR 0005).
 *
 * @module collection/wanted/testing/wanted-item-store-contract
 */
import { expect } from "vitest";
import { WANTED_DEFAULTS } from "@/lib/collection/wanted/wanted-item";
import type {
  NewWantedItem,
  WantedItemStore,
} from "@/lib/collection/wanted/wanted-item-store";
import { wishKeyOf } from "@/lib/collection/wanted/wish-key";

/** A store under test, with a way to fill it. */
export interface WantedItemStoreHarness {
  readonly store: WantedItemStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
}

/** One promise of the port. */
export interface WantedItemStoreCase {
  readonly name: string;
  readonly run: (harness: WantedItemStoreHarness) => Promise<void>;
}

const START = { after: null, limit: 50 } as const;

/** A card wanted in any printing, named and told apart by `name`. */
export const aWish = (
  name: string,
  overrides: Partial<NewWantedItem> = {}
): NewWantedItem => ({
  oracleId: `oracle-${name}`,
  cardName: name,
  scryfallId: `printing-${name}`,
  setCode: "cmm",
  collectorNumber: "1",
  source: "manual",
  ...WANTED_DEFAULTS,
  ...overrides,
});

async function namesOf(store: WantedItemStore, userId: string) {
  const { items } = await store.page(userId, START);
  return items.map(({ cardName }) => cardName);
}

/** Gives a player these cards, in this order. @returns the ids, in the same order */
async function listed(
  store: WantedItemStore,
  userId: string,
  names: readonly string[]
): Promise<readonly string[]> {
  const ids: string[] = [];
  for (const name of names) {
    const { item } = await store.add(userId, aWish(name), ids.at(-1) ?? null);
    ids.push(item.id);
  }
  return ids;
}

/** The cases every adapter runs. */
export const WANTED_ITEM_STORE_CASES: readonly WantedItemStoreCase[] = [
  {
    name: "gives a new account an empty list",
    run: async ({ store, seedAccount }) => {
      expect(await store.page(await seedAccount(), START)).toEqual({
        items: [],
        total: 0,
        hasMore: false,
      });
    },
  },
  {
    name: "keeps every field of an item, for its owner alone",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const wish = aWish("Delver of Secrets // Insectile Aberration", {
        quantity: 3,
        strictness: "exact",
        finish: "etched",
        language: "zht",
        minCondition: "LP",
        priority: "high",
        forGifts: false,
        forTrade: true,
        source: "plan",
      });

      const { kind, item } = await store.add(ana, wish, null);

      expect(kind).toBe("added");
      expect(item).toMatchObject(wish);
      expect(await store.page(ana, START)).toEqual({
        items: [item],
        total: 1,
        hasMore: false,
      });
      expect((await store.find(ana, item.id))?.item).toEqual(item);
      expect(await store.find(bo, item.id)).toBeNull();
      expect((await store.page(bo, START)).total).toBe(0);
    },
  },
  {
    name: "adds a card first, or right after another, or first when that one is not on the list",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [theirs] = await listed(store, bo, ["Theirs"]);
      const [, b] = await listed(store, ana, ["A", "B", "C"]);

      await store.add(ana, aWish("First"), null);
      await store.add(ana, aWish("After B"), b);
      await store.add(ana, aWish("After theirs"), theirs);

      expect(await namesOf(store, ana)).toEqual([
        "After theirs",
        "First",
        "A",
        "B",
        "After B",
        "C",
      ]);
    },
  },
  {
    name: "holds a wish once, even added many times at once",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();

      const outcomes = await Promise.all(
        [1, 2, 3, 4].map((quantity) =>
          store.add(ana, aWish("Sol Ring", { quantity }), null)
        )
      );

      expect(outcomes.filter(({ kind }) => kind === "added")).toHaveLength(1);
      expect(new Set(outcomes.map(({ item }) => item.id)).size).toBe(1);
      expect(await namesOf(store, ana)).toEqual(["Sol Ring"]);
    },
  },
  {
    name: "gives each of the cards added at once a place of its own",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();

      await Promise.all(
        ["A", "B", "C", "D"].map((name) => store.add(ana, aWish(name), null))
      );

      const { items } = await store.page(ana, START);
      expect(new Set(items.map(({ position }) => position)).size).toBe(4);
    },
  },
  {
    name: "gives the list in parts",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      await listed(store, ana, ["A", "B", "C"]);

      const first = await store.page(ana, { after: null, limit: 2 });
      const last = await store.page(ana, {
        after: first.items[1].position,
        limit: 2,
      });

      expect(first.items.map(({ cardName }) => cardName)).toEqual(["A", "B"]);
      expect(first).toMatchObject({ total: 3, hasMore: true });
      expect(last.items.map(({ cardName }) => cardName)).toEqual(["C"]);
      expect(last).toMatchObject({ total: 3, hasMore: false });
    },
  },
  {
    name: "gives the whole list at once, in its order, for its owner alone",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a] = await listed(store, ana, ["A", "B", "C"]);
      await listed(store, bo, ["Theirs"]);
      await store.place(ana, a, null);

      const all = await store.all(ana);

      expect(all.map(({ cardName }) => cardName)).toEqual(["A", "B", "C"]);
      expect(all).toEqual((await store.page(ana, START)).items);
      expect(await store.all(await seedAccount())).toEqual([]);
    },
  },
  {
    name: "tells which of some wishes its owner's list holds",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      await listed(store, ana, ["A", "B"]);
      await listed(store, bo, ["C"]);
      const [a, c, foil] = [
        aWish("A"),
        aWish("C"),
        aWish("B", { finish: "foil" }),
      ].map(wishKeyOf);

      expect(await store.heldAmong(ana, [a, c, foil])).toEqual(new Set([a]));
      expect(await store.heldAmong(ana, [])).toEqual(new Set());
    },
  },
  {
    name: "adds many items first, in their order, and leaves those it holds as they are",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      await listed(store, ana, ["A", "B"]);
      await listed(store, bo, ["C"]);
      const [c, b, d] = [
        aWish("C", { quantity: 4, strictness: "exact", finish: "foil" }),
        aWish("B", { quantity: 9 }),
        aWish("D"),
      ];

      expect(await store.addAll(ana, [c, b, d])).toEqual(
        new Set([wishKeyOf(c), wishKeyOf(d)])
      );

      const items = await store.all(ana);
      expect(items.map(({ cardName }) => cardName)).toEqual([
        "C",
        "D",
        "A",
        "B",
      ]);
      expect(items[0]).toMatchObject(c);
      expect(items[3].quantity).toBe(1);
      expect(await namesOf(store, bo)).toEqual(["C"]);
      // The same again, as after an answer that got lost.
      expect(await store.addAll(ana, [c, b, d])).toEqual(new Set());
      expect(await store.all(ana)).toEqual(items);
    },
  },
  {
    name: "holds a wish once, and gives each item a place, when lists are added at once",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();

      const added = await Promise.all([
        store.addAll(ana, [aWish("A"), aWish("B")]),
        store.addAll(ana, [aWish("B"), aWish("C")]),
        store.add(ana, aWish("A"), null),
      ]);

      const items = await store.all(ana);
      expect(items.map(({ cardName }) => cardName).toSorted()).toEqual([
        "A",
        "B",
        "C",
      ]);
      expect(new Set(items.map(({ position }) => position)).size).toBe(3);
      const timesAdded =
        added[0].size + added[1].size + (added[2].kind === "added" ? 1 : 0);
      expect(timesAdded).toBe(3);
    },
  },
  {
    name: "gives the whole list with the version of each item, for its owner alone",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a, b] = await listed(store, ana, ["A", "B"]);
      await listed(store, bo, ["Theirs"]);

      expect(await store.held(ana)).toEqual([
        await store.find(ana, a),
        await store.find(ana, b),
      ]);
    },
  },
  {
    name: "adds, recounts and removes in one go, and keeps the place and the rest of each item",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a, b, c] = await listed(store, ana, ["A", "B", "C"]);
      await listed(store, bo, ["A"]);
      const [heldA, heldB, heldC] = await store.held(ana);
      const [d, e] = [
        aWish("D", { source: "plan", quantity: 3 }),
        aWish("E", { source: "plan" }),
      ];

      expect(
        await store.rewrite(ana, {
          add: [d, e],
          recount: [
            { id: a, version: heldA.version, quantity: 7 },
            { id: c, version: heldC.version, quantity: 5 },
          ],
          remove: [{ id: b, version: heldB.version }],
        })
      ).toBe("written");

      const items = await store.all(ana);
      expect(items.slice(0, 2)).toMatchObject([d, e]);
      expect(items.slice(2)).toEqual([
        { ...heldA.item, quantity: 7 },
        { ...heldC.item, quantity: 5 },
      ]);
      expect((await store.find(ana, a))?.version).not.toBe(heldA.version);
      expect(await store.all(bo)).toMatchObject([{ quantity: 1 }]);
    },
  },
  {
    name: "writes nothing at all when one item changed or left, is another player's, or is wished for already",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a, b] = await listed(store, ana, ["A", "B"]);
      const [theirs] = await listed(store, bo, ["Theirs"]);
      const version = (await store.find(ana, a))?.version ?? 0;
      const before = await store.held(ana);
      const good = {
        add: [aWish("C")],
        recount: [{ id: a, version, quantity: 2 }],
        remove: [{ id: b, version: before[1].version }],
      };

      for (const bad of [
        { ...good, recount: [{ id: a, version: version + 1, quantity: 2 }] },
        {
          ...good,
          recount: [...good.recount, { ...good.recount[0], id: theirs }],
        },
        { ...good, remove: [{ id: b, version: version + 9 }] },
        { ...good, remove: [...good.remove, { id: "never-was", version }] },
        { ...good, add: [aWish("C"), aWish("A")] },
      ]) {
        expect(await store.rewrite(ana, bad)).toBe("stale");
        expect(await store.held(ana)).toEqual(before);
      }
      expect(await namesOf(store, bo)).toEqual(["Theirs"]);
      expect(await store.rewrite(ana, good)).toBe("written");
    },
  },
  {
    name: "rewrites a list once when two tabs send the same at once",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [a] = await listed(store, ana, ["A", "B"]);
      const version = (await store.find(ana, a))?.version ?? 0;
      const same = {
        add: [aWish("C")],
        recount: [{ id: a, version, quantity: 2 }],
        remove: [],
      };

      const outcomes = await Promise.all([
        store.rewrite(ana, same),
        store.rewrite(ana, same),
      ]);

      expect(outcomes.toSorted()).toEqual(["stale", "written"]);
      expect(await namesOf(store, ana)).toEqual(["C", "A", "B"]);
    },
  },
  {
    name: "changes what an item says, where it stands",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [a] = await listed(store, ana, ["A", "B"]);
      const held = await store.find(ana, a);
      const next = aWish("A", { quantity: 4, finish: "foil", forGifts: false });

      expect(
        await store.change(ana, { id: a, version: held?.version ?? 0 }, next)
      ).toBe("changed");

      const { items } = await store.page(ana, START);
      expect(items[0]).toEqual({
        ...next,
        id: a,
        position: held?.item.position,
      });
      expect(items).toHaveLength(2);
      // The wish it no longer says may be made again, and the new one may not.
      expect((await store.add(ana, aWish("A"), null)).kind).toBe("added");
      expect((await store.add(ana, next, null)).kind).toBe("listed");
    },
  },
  {
    name: "refuses a change made against an item that has changed or left, or is another player's",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a] = await listed(store, ana, ["A"]);
      const version = (await store.find(ana, a))?.version ?? 0;
      const two = aWish("A", { quantity: 2 });
      const three = aWish("A", { quantity: 3 });

      expect(await store.change(bo, { id: a, version }, three)).toBe("stale");
      expect(await store.change(ana, { id: a, version }, two)).toBe("changed");
      expect(await store.change(ana, { id: a, version }, three)).toBe("stale");
      expect((await store.find(ana, a))?.item.quantity).toBe(2);

      await store.remove(ana, a);
      expect(await store.change(ana, { id: a, version }, three)).toBe("stale");
      expect(await namesOf(store, ana)).toEqual([]);
    },
  },
  {
    name: "refuses a change that would say another item's wish",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [a, b] = await listed(store, ana, ["A", "B"]);
      const version = (await store.find(ana, b))?.version ?? 0;

      expect(
        await store.change(ana, { id: b, version }, aWish("A", { quantity: 9 }))
      ).toBe("sameWish");

      expect(await namesOf(store, ana)).toEqual(["A", "B"]);
      expect((await store.find(ana, a))?.item.quantity).toBe(1);
    },
  },
  {
    name: "moves an item first, last or between two others",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [a, b, c, d] = await listed(store, ana, ["A", "B", "C", "D"]);

      expect(await store.place(ana, c, null)).toBe(true);
      expect(await namesOf(store, ana)).toEqual(["C", "A", "B", "D"]);
      expect(await store.place(ana, c, b)).toBe(true);
      expect(await namesOf(store, ana)).toEqual(["A", "B", "C", "D"]);
      expect(await store.place(ana, a, d)).toBe(true);
      expect(await namesOf(store, ana)).toEqual(["B", "C", "D", "A"]);
      // Where it already is, and after itself: nothing moves.
      expect(await store.place(ana, a, d)).toBe(true);
      expect(await store.place(ana, c, c)).toBe(true);
      expect(await namesOf(store, ana)).toEqual(["B", "C", "D", "A"]);
    },
  },
  {
    name: "moves nothing for an item the list does not hold, on either side",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a] = await listed(store, ana, ["A", "B"]);
      const [theirs] = await listed(store, bo, ["Theirs", "Theirs too"]);

      for (const missing of [theirs, "never-was"]) {
        expect(await store.place(ana, missing, null)).toBe(false);
        expect(await store.place(ana, a, missing)).toBe(false);
      }

      expect(await namesOf(store, ana)).toEqual(["A", "B"]);
      expect(await namesOf(store, bo)).toEqual(["Theirs", "Theirs too"]);
    },
  },
  {
    name: "keeps every item at a place of its own when two tabs move them at once",
    run: async ({ store, seedAccount }) => {
      const ana = await seedAccount();
      const [a, b, c, d] = await listed(store, ana, ["A", "B", "C", "D"]);

      await Promise.all([
        store.place(ana, a, c),
        store.place(ana, d, a),
        store.place(ana, b, null),
        store.place(ana, c, d),
      ]);

      const { items } = await store.page(ana, START);
      expect(items).toHaveLength(4);
      expect(new Set(items.map(({ position }) => position)).size).toBe(4);
    },
  },
  {
    name: "removes an item for its owner alone, and does nothing the second time",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const [a] = await listed(store, ana, ["A", "B"]);

      await store.remove(bo, a);
      expect(await namesOf(store, ana)).toEqual(["A", "B"]);

      await store.remove(ana, a);
      await store.remove(ana, a);
      expect(await namesOf(store, ana)).toEqual(["B"]);
    },
  },
  {
    name: "forgets the list of a deleted account, and no other",
    run: async ({ store, seedAccount, deleteAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      await listed(store, ana, ["A"]);
      await listed(store, bo, ["B"]);

      await deleteAccount(ana);

      expect(await namesOf(store, ana)).toEqual([]);
      expect(await namesOf(store, bo)).toEqual(["B"]);
    },
  },
];
