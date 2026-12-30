/**
 * `/api/wishlist-reservations/[id]`: one of the caller's own reservations (I-56 slice 4).
 *
 * Collection context. Somebody else's answers as one that does not exist.
 *
 * @module api/wishlist-reservations/[id]
 */
import { ownReservationsHandlers } from "@/app/api/wishlist-reservations/reservation-handlers";
import type { RouteParams } from "@/lib/api/route-kit";
import { readCurrentSession } from "@/lib/auth/session-registry/current-session";
import { giftReservations } from "@/lib/collection/wanted/gifts/reservations/gift-reservations.server";
import { checkRateLimit } from "@/lib/rate-limit";

const handlers = ownReservationsHandlers({
  readSession: readCurrentSession,
  reservations: giftReservations,
  spend: (subject) => checkRateLimit("gift-reservation", subject),
});

/** PATCH /api/wishlist-reservations/[id]: `{ "change": "bought" }`, `release` or `renew`. */
export async function PATCH(request: Request, { params }: RouteParams<"id">) {
  return handlers.PATCH(request, (await params).id);
}
