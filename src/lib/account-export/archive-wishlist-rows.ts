/**
 * The rows of wanted lists the account archive is built from (I-56): the account's own list and its
 * gift settings, and what the account reserved on other people's.
 *
 * Identity context, pure.
 *
 * @module account-export/archive-wishlist-rows
 */
import type { ArchivedGiftReservationRow } from "./archive-gift-reservations";
import type { ArchivedWantedItemRow } from "./archive-wanted-items";
import type { ArchivedWishlistSettingsRow } from "./archive-wishlist-settings";

export interface ArchivedWishlistRows {
  /** In the player's own order. */
  readonly wantedItems: readonly ArchivedWantedItemRow[];
  /** One row at most. */
  readonly wishlistSettings: readonly ArchivedWishlistSettingsRow[];
  /** The first made first; those the account made, never those made on its own list. */
  readonly giftReservations: readonly ArchivedGiftReservationRow[];
}
