/**
 * The account's gift settings, for the account archive (I-56 slice 3): the columns read, and what the
 * archive says of them.
 *
 * Identity context, pure. The link's token is left out, as a shared deck's is: it opens the page for
 * whoever reads it. Its owner copies it from their wanted list.
 *
 * @module account-export/archive-wishlist-settings
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { GIFT_AUDIENCES } from "@/lib/collection/wanted/gifts/gift-settings";

/** The gift settings' exported columns. */
export const ARCHIVED_WISHLIST_SETTINGS = {
  giftAudience: true,
  showPrices: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.WishlistSettingsSelect;

/** The settings as the reader returns them. */
export type ArchivedWishlistSettingsRow = Prisma.WishlistSettingsGetPayload<{
  select: typeof ARCHIVED_WISHLIST_SETTINGS;
}>;

/** Who sees the gift page, and whether it gives prices. */
export const archivedWishlistSettings = z.strictObject({
  giftAudience: z.enum(GIFT_AUDIENCES),
  showPrices: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

/** @returns the settings as the archive publishes them */
export function archivedWishlistSettingsOf(
  row: ArchivedWishlistSettingsRow
): z.infer<typeof archivedWishlistSettings> {
  return {
    // A word only a later version knows shares nothing by this one's link.
    giftAudience: row.giftAudience === "link" ? "link" : "private",
    showPrices: row.showPrices,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
