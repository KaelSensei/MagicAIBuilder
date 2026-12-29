/**
 * What the account reserved on other people's gift lists, for the account archive (I-56 slice 4): the
 * columns read, and what the archive says of them.
 *
 * Identity context, pure. It says neither whose list a card is on nor whether the owner has removed
 * it since. What others reserved on the account's own list is in nobody's archive: its owner is not
 * told that there is anything (requirement 4.3).
 *
 * @module account-export/archive-gift-reservations
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { RESERVATION_STATES } from "@/lib/collection/wanted/gifts/reservations/reservation";

/** A reservation's exported columns. */
export const ARCHIVED_GIFT_RESERVATION = {
  cardName: true,
  copies: true,
  state: true,
  createdAt: true,
  renewedAt: true,
} as const satisfies Prisma.GiftReservationSelect;

/** A reservation as the reader returns it. */
export type ArchivedGiftReservationRow = Prisma.GiftReservationGetPayload<{
  select: typeof ARCHIVED_GIFT_RESERVATION;
}>;

/** A card the account said it was buying, what it said last, and when. */
export const archivedGiftReservation = z.strictObject({
  cardName: z.string(),
  copies: z.number().int(),
  state: z.enum(RESERVATION_STATES),
  createdAt: z.iso.datetime(),
  renewedAt: z.iso.datetime().nullable(),
});

/** @returns the reservation as the archive publishes it */
export function archivedGiftReservationOf({
  state,
  createdAt,
  renewedAt,
  ...row
}: ArchivedGiftReservationRow): z.infer<typeof archivedGiftReservation> {
  return {
    ...row,
    // A word only a later version knows holds no copies in this one.
    state: RESERVATION_STATES.find((known) => known === state) ?? "released",
    createdAt: createdAt.toISOString(),
    renewedAt: renewedAt?.toISOString() ?? null,
  };
}
