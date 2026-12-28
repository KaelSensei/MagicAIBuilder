/**
 * The wishes of one paste: lines that ask for the same wish are one, with their copies added up
 * (I-56 requirement 1.6).
 *
 * Collection context, domain, pure. The browser gathers a paste to preview it, and the use case
 * gathers what it is sent, since a list never holds a wish twice (`wish-key.ts`).
 *
 * @module collection/wanted/gather-wishes
 */
import { MAX_WANTED_QUANTITY, type Wish } from "./wanted-item";
import { wishKeyOf } from "./wish-key";

/** A wish of a paste. */
export interface GatheredWish<Asked extends Wish = Wish> {
  /** What the first line that asks for it says, with the copies of them all, within the bound. */
  readonly wish: Asked;
  /** Whether the lines ask for more copies than one item takes. */
  readonly isCut: boolean;
}

/** @param asked - what each line asks for, in order; its copies may pass the bound */
export function gatherWishes<Asked extends Wish>(
  asked: readonly Asked[]
): readonly GatheredWish<Asked>[] {
  const byKey = new Map<string, Asked>();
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
