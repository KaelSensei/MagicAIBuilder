/**
 * The items open to gifts, over wanted items in memory: the fake of `GiftItems`. It refuses a slice of
 * nothing, which would cost the database a query, and one that starts before the first item.
 *
 * @module collection/wanted/gifts/testing/in-memory-gift-items
 */
import type { GiftItems } from "@/lib/collection/wanted/gifts/gift-items";
import type { Priority } from "@/lib/collection/wanted/wanted-item";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";

/** @param store - where the players keep their wanted lists */
export function inMemoryGiftItems(
  store: Pick<WantedItemStore, "all">
): GiftItems {
  const of = async (ownerId: string, priority: Priority) =>
    (await store.all(ownerId)).filter(
      (item) => item.forGifts && item.priority === priority
    );
  return {
    counts: async (ownerId) => ({
      high: (await of(ownerId, "high")).length,
      normal: (await of(ownerId, "normal")).length,
      low: (await of(ownerId, "low")).length,
    }),
    read: async (ownerId, { priority, skip, take }) => {
      if (!(skip >= 0 && take >= 1)) throw new RangeError("No such slice");
      return (await of(ownerId, priority)).slice(skip, skip + take);
    },
  };
}
