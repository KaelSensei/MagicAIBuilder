/**
 * The port a player's wanted items are kept behind (I-56 slice 1).
 *
 * Collection context, application, types only. `prisma-wanted-item-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-wanted-item-store.ts` the fake; both pass the contract in
 * `testing/wanted-item-store-contract.ts`.
 *
 * Every call names the player: an item of somebody else answers as one that does not exist, so no
 * caller can tell them apart. A list never holds the same wish twice (`wish-key.ts`), nor two items
 * at one place, whatever is sent at once.
 *
 * @module collection/wanted/wanted-item-store
 */
import type { WantedItem, WantedSource, Wish } from "./wanted-item";

/** An item before it is stored. */
export type NewWantedItem = Wish & { readonly source: WantedSource };

/** Part of a list, in the owner's order. */
export interface WantedPage {
  readonly items: readonly WantedItem[];
  /** The items of the whole list. */
  readonly total: number;
  /** Whether items come after the last of these. */
  readonly hasMore: boolean;
}

/** An item as it was read, for a change made against it. */
export interface HeldWantedItem {
  readonly item: WantedItem;
  /** Moves with every change of the item, but not with its place. */
  readonly version: number;
}

/** Where the items are kept. Every call rejects when the store fails. */
export interface WantedItemStore {
  /** @returns the first `limit` items placed after `after`, or from the start for null */
  readonly page: (
    userId: string,
    range: { readonly after: number | null; readonly limit: number }
  ) => Promise<WantedPage>;
  readonly find: (userId: string, id: string) => Promise<HeldWantedItem | null>;
  /**
   * Puts an item right after another, or first: for a null `after`, and for one that has left.
   *
   * @returns `listed`, with nothing written, when the list already holds the wish
   */
  readonly add: (
    userId: string,
    item: NewWantedItem,
    after: string | null
  ) => Promise<{
    readonly kind: "added" | "listed";
    readonly item: WantedItem;
  }>;
  /** @returns every item of the list, in the owner's order */
  readonly all: (userId: string) => Promise<readonly WantedItem[]>;
  /** @returns those of these wishes (`wishKeyOf`) the list holds */
  readonly heldAmong: (
    userId: string,
    wishKeys: readonly string[]
  ) => Promise<ReadonlySet<string>>;
  /**
   * Puts items before all the others, in this order, all or none. A wish the list holds already is
   * left as it is, where it is.
   *
   * @param items - at least one, and no wish twice
   * @returns the wishes (`wishKeyOf`) that were added
   */
  readonly addAll: (
    userId: string,
    items: readonly NewWantedItem[]
  ) => Promise<ReadonlySet<string>>;
  /**
   * Replaces what an item says; its place stays.
   *
   * @returns `stale` when the item changed or left since it was read, `sameWish` when another item
   *   already says it. Nothing is written then.
   */
  readonly change: (
    userId: string,
    held: { readonly id: string; readonly version: number },
    next: NewWantedItem
  ) => Promise<"changed" | "stale" | "sameWish">;
  /**
   * Moves an item right after another, or first for null.
   *
   * @returns false, with nothing moved, when the list does not hold both
   */
  readonly place: (
    userId: string,
    id: string,
    after: string | null
  ) => Promise<boolean>;
  /** Removes an item. Without it, does nothing. */
  readonly remove: (userId: string, id: string) => Promise<void>;
}
