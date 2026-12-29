/**
 * Reads the account's wanted cards, gift settings and what it reserved for others, for its archive
 * (I-56 slices 1 to 4).
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-wanted-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isMissingColumn } from "@/lib/db/prisma-errors";
import {
  ARCHIVED_WANTED_ITEM,
  type ArchivedWantedItemRow,
} from "./archive-wanted-items";
import { ARCHIVED_GIFT_RESERVATION } from "./archive-gift-reservations";
import type { ArchivedWishlistRows } from "./archive-wishlist-rows";
import { ARCHIVED_WISHLIST_SETTINGS } from "./archive-wishlist-settings";
import { noneBeforeTheTable } from "./none-before-the-table";

/** Everything the account's archive says of wanted lists, its own and other people's. */
export async function readWishlistRows(
  userId: string
): Promise<ArchivedWishlistRows> {
  const [wantedItems, wishlistSettings, giftReservations] = await Promise.all([
    readWantedRows(userId),
    readWishlistSettings(userId),
    readGiftReservations(userId),
  ]);
  return { wantedItems, wishlistSettings, giftReservations };
}

/** @returns the wanted cards in the player's own order, none before their table exists */
const readWantedRows = (userId: string) =>
  noneBeforeTheTable(wantedRowsOf(userId));

/** @returns the player's gift settings, none before they chose any or before their table exists */
const readWishlistSettings = (userId: string) =>
  noneBeforeTheTable(
    prisma.wishlistSettings.findMany({
      where: { userId },
      select: ARCHIVED_WISHLIST_SETTINGS,
    })
  );

/** @returns what the account reserved on other people's lists, the first made first */
const readGiftReservations = (userId: string) =>
  noneBeforeTheTable(
    prisma.giftReservation.findMany({
      where: { reserverUserId: userId },
      orderBy: { createdAt: "asc" },
      select: ARCHIVED_GIFT_RESERVATION,
    })
  );

/**
 * The archive must not leave out cards the player has: until the migration that adds `source`, they
 * are read without it, and the player asked for each of them.
 */
async function wantedRowsOf(userId: string): Promise<ArchivedWantedItemRow[]> {
  const query = { where: { userId }, orderBy: { position: "asc" } } as const;
  try {
    return await prisma.wantedItem.findMany({
      ...query,
      select: ARCHIVED_WANTED_ITEM,
    });
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    const { source: _source, ...columns } = ARCHIVED_WANTED_ITEM;
    const rows = await prisma.wantedItem.findMany({
      ...query,
      select: columns,
    });
    return rows.map((row) => ({ ...row, source: "manual" }));
  }
}
