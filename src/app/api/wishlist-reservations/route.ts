/**
 * `/api/wishlist-reservations`: what the caller reserved on the gift pages of others (I-56 slice 4).
 *
 * Collection context. Open to guests: a browser names itself by its key, in a header.
 *
 * @module api/wishlist-reservations
 */
import { readCurrentSession } from "@/lib/auth/session-registry/current-session";
import { giftReservations } from "@/lib/collection/wanted/gifts/reservations/gift-reservations.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { ownReservationsHandlers } from "./reservation-handlers";

const handlers = ownReservationsHandlers({
  readSession: readCurrentSession,
  reservations: giftReservations,
  spend: (subject) => checkRateLimit("gift-marks", subject),
});

/** GET /api/wishlist-reservations: `{ "lists": HeldList[] }`, empty for a stranger. */
export async function GET(request: Request) {
  return handlers.GET(request);
}
