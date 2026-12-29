/**
 * Wanted items in memory: the fake of `WantedItemStore`.
 *
 * @module collection/wanted/testing/in-memory-wanted-item-store
 */
import type {
  HeldWantedItem,
  ItemVersion,
  WantedItemStore,
} from "@/lib/collection/wanted/wanted-item-store";
import { wishKeyOf } from "@/lib/collection/wanted/wish-key";

/** The fake, and what the database does to its rows. */
export interface InMemoryWantedItemStore {
  readonly store: WantedItemStore;
  readonly deleteAccount: (userId: string) => void;
}

type List = readonly HeldWantedItem[];

/** The list with room made for one item: right after another, or first without it. */
function makeRoom(
  list: List,
  after: string | null
): { readonly list: List; readonly position: number } {
  const anchor = list.find(({ item }) => item.id === after)?.item.position;
  if (anchor === undefined) {
    return { list, position: (list[0]?.item.position ?? 0) - 1 };
  }
  return {
    position: anchor + 1,
    list: list.map((held) =>
      held.item.position > anchor
        ? {
            ...held,
            item: { ...held.item, position: held.item.position + 1 },
          }
        : held
    ),
  };
}

/** @returns a store in which nobody wants anything */
export function inMemoryWantedItemStore(): InMemoryWantedItemStore {
  const lists = new Map<string, List>();
  const listOf = (userId: string): List => lists.get(userId) ?? [];
  const keep = (userId: string, list: List) =>
    lists.set(
      userId,
      list.toSorted((a, b) => a.item.position - b.item.position)
    );
  let added = 0;

  const store: WantedItemStore = {
    async page(userId, { after, limit }) {
      const list = listOf(userId);
      const rest = list.filter(
        ({ item }) => after === null || item.position > after
      );
      return {
        items: rest.slice(0, limit).map(({ item }) => item),
        total: list.length,
        hasMore: rest.length > limit,
      };
    },

    find: async (userId, id) =>
      listOf(userId).find(({ item }) => item.id === id) ?? null,

    async add(userId, wish, after) {
      const key = wishKeyOf(wish);
      const same = listOf(userId).find(({ item }) => wishKeyOf(item) === key);
      if (same) return { kind: "listed", item: same.item };

      added += 1;
      const { list, position } = makeRoom(listOf(userId), after);
      const item = { ...wish, id: `item-${added}`, position };
      keep(userId, [...list, { item, version: 1 }]);
      return { kind: "added", item };
    },

    held: async (userId) => listOf(userId),

    all: async (userId) => listOf(userId).map(({ item }) => item),

    heldAmong: async (userId, wishKeys) => {
      const held = new Set(listOf(userId).map(({ item }) => wishKeyOf(item)));
      return new Set(wishKeys.filter((key) => held.has(key)));
    },

    async addAll(userId, wishes) {
      const list = listOf(userId);
      const held = new Set(list.map(({ item }) => wishKeyOf(item)));
      const fresh = wishes.filter((wish) => !held.has(wishKeyOf(wish)));
      const first = (list[0]?.item.position ?? 0) - fresh.length;
      const rows = fresh.map((wish, nth) => {
        added += 1;
        const item = { ...wish, id: `item-${added}`, position: first + nth };
        return { item, version: 1 };
      });
      keep(userId, [...rows, ...list]);
      return new Set(fresh.map(wishKeyOf));
    },

    async rewrite(userId, { add, recount, remove }) {
      const list = listOf(userId);
      const isHeld = ({ id, version }: ItemVersion) =>
        list.some((held) => held.item.id === id && held.version === version);
      const removed = new Set(remove.map(({ id }) => id));
      const staying = list.filter(({ item }) => !removed.has(item.id));
      const keys = new Set(staying.map(({ item }) => wishKeyOf(item)));
      if (
        ![...recount, ...remove].every(isHeld) ||
        add.some((wish) => keys.has(wishKeyOf(wish)))
      ) {
        return "stale";
      }
      const copies = new Map(recount.map(({ id, quantity }) => [id, quantity]));
      keep(
        userId,
        staying.map((held) => {
          const quantity = copies.get(held.item.id);
          return quantity === undefined
            ? held
            : { item: { ...held.item, quantity }, version: held.version + 1 };
        })
      );
      await store.addAll(userId, add);
      return "written";
    },

    async change(userId, { id, version }, next) {
      const list = listOf(userId);
      const held = list.find(({ item }) => item.id === id);
      if (held?.version !== version) return "stale";
      const key = wishKeyOf(next);
      const others = list.filter((other) => other !== held);
      if (others.some(({ item }) => wishKeyOf(item) === key)) {
        return "sameWish";
      }
      const { position } = held.item;
      const item = { ...next, id, position };
      keep(userId, [...others, { item, version: version + 1 }]);
      return "changed";
    },

    async place(userId, id, after) {
      const holds = (wanted: string) =>
        listOf(userId).some(({ item }) => item.id === wanted);
      if (!holds(id) || (after !== null && !holds(after))) return false;
      const { list, position } = makeRoom(listOf(userId), after);
      keep(
        userId,
        list.map((held) =>
          held.item.id === id
            ? { ...held, item: { ...held.item, position } }
            : held
        )
      );
      return true;
    },

    async remove(userId, id) {
      keep(
        userId,
        listOf(userId).filter(({ item }) => item.id !== id)
      );
    },
  };
  return { store, deleteAccount: (userId) => void lists.delete(userId) };
}
