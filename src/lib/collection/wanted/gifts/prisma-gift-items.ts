/**
 * The items open to gifts, from the `WantedItem` rows (I-56 slice 3).
 *
 * Collection context, Prisma adapter of `gift-items.ts`. The priority is stored as a word whose
 * alphabet is not its order, so a page asks for one priority at a time and never for a whole list.
 *
 * @module collection/wanted/gifts/prisma-gift-items
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { Priority } from "@/lib/collection/wanted/wanted-item";
import {
  WANTED_ITEM_ROW,
  wantedItemOf,
} from "@/lib/collection/wanted/wanted-item-row";
import type { GiftItems } from "./gift-items";

/** The rows of one priority. A word this version does not know reads as `normal`, as `wantedItemOf` has it. */
function openToGifts(
  userId: string,
  priority: Priority
): Prisma.WantedItemWhereInput {
  return {
    userId,
    forGifts: true,
    priority: priority === "normal" ? { notIn: ["high", "low"] } : priority,
  };
}

/** @param client - the application's Prisma client, or a test's */
export function prismaGiftItems(client: PrismaClient): GiftItems {
  const count = (userId: string, priority: Priority) =>
    client.wantedItem.count({ where: openToGifts(userId, priority) });
  return {
    async counts(ownerId) {
      const [high, normal, low] = await Promise.all([
        count(ownerId, "high"),
        count(ownerId, "normal"),
        count(ownerId, "low"),
      ]);
      return { high, normal, low };
    },

    async read(ownerId, { priority, skip, take }) {
      const rows = await client.wantedItem.findMany({
        where: openToGifts(ownerId, priority),
        select: { id: true, ...WANTED_ITEM_ROW },
        orderBy: { position: "asc" },
        skip,
        take,
      });
      return rows.map(wantedItemOf);
    },
  };
}
