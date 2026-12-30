/**
 * What the `GiftReservation` rows and their lists read as.
 *
 * Collection context, Prisma adapter, shared by `prisma-gift-reservation-store.ts` alone.
 *
 * @module collection/wanted/gifts/reservations/prisma-gift-reservation-rows
 */
import type { Prisma } from "@prisma/client";
import type { ReservedList, StoredReservation } from "./gift-reservation-store";
import { RESERVATION_STATES, type ReservationState } from "./reservation";

/** The columns `listOf` reads. */
export const LIST_ROW = {
  id: true,
  userId: true,
  shareToken: true,
  reservationRound: true,
  reservationsResetAt: true,
} as const satisfies Prisma.WishlistSettingsSelect;

/** The columns `reservationOf` reads. */
export const RESERVATION_ROW = {
  id: true,
  wantedItemId: true,
  wantedItem: { select: { forGifts: true } },
  cardName: true,
  copies: true,
  reserverUserId: true,
  manageKeyHash: true,
  linkHash: true,
  round: true,
  state: true,
  createdAt: true,
  renewedAt: true,
} as const satisfies Prisma.GiftReservationSelect;

export const listOf = (
  row: Prisma.WishlistSettingsGetPayload<{ select: typeof LIST_ROW }>
): ReservedList => ({
  id: row.id,
  ownerId: row.userId,
  token: row.shareToken,
  round: row.reservationRound,
  resetAt: row.reservationsResetAt,
});

/** A word only a later version of the site knows reads as `active`: it keeps its copies from others. */
const stateOf = (stored: string): ReservationState =>
  RESERVATION_STATES.find((state) => state === stored) ?? "active";

export function reservationOf({
  wantedItemId,
  wantedItem,
  reserverUserId,
  manageKeyHash,
  state,
  ...row
}: Prisma.GiftReservationGetPayload<{
  select: typeof RESERVATION_ROW;
}>): StoredReservation {
  return {
    ...row,
    giftId: wantedItemId,
    isOnThePage: wantedItem?.forGifts ?? false,
    reserverId: reserverUserId,
    keyHash: manageKeyHash,
    state: stateOf(state),
  };
}
