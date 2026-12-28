/**
 * The wishes of one paste: lines that ask for the same wish are one, with their copies added up
 * (I-56 requirement 1.6).
 *
 * Collection context, domain, pure. The browser gathers a paste to preview it, and the use case
 * gathers what it is sent, since a list never holds a wish twice (`wish-key.ts`).
 *
 * @module collection/wanted/gather-wishes
 */
import { MAX_WANTED_QUANTITY } from "./wanted-item";
import type { NewWantedItem } from "./wanted-item-store";
import { wishKeyOf } from "./wish-key";

/** A wish of a paste. */
export interface GatheredWish<Wish extends NewWantedItem = NewWantedItem> {
  /** What the first line that asks for it says, with the copies of them all, within the bound. */
  readonly wish: Wish;
  /** Whether the lines ask for more copies than one item takes. */
  readonly isCut: boolean;
}

/** @param asked - what each line asks for, in order; its copies may pass the bound */
export function gatherWishes<Wish extends NewWantedItem>(
  asked: readonly Wish[]
): readonly GatheredWish<Wish>[] {
  const byKey = new Map<string, Wish>();
  for (const wish of asked) {
    const key = wishKeyOf(wish);
    const first = byKey.get(key);
    byKey.set(
      key,
      first ? { ...first, quantity: first.quantity + wish.quantity } : wish
    );
  }
  return [...byKey.values()].map((wish) => ({
    wish: {
      ...wish,
      quantity: Math.min(wish.quantity, MAX_WANTED_QUANTITY),
    },
    isCut: wish.quantity > MAX_WANTED_QUANTITY,
  }));
}
