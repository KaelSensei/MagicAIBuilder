/**
 * `/api/wishlist-share/[token]/reservations`: what is being bought from a gift page, and a new
 * reservation (I-56 slice 4).
 *
 * Collection context. The link's token is the credential; the session, when there is one, says whose
 * reservations are the caller's, and refuses the list's owner.
 *
 * @module api/wishlist-share/[token]/reservations
 */
import { giftPageHandlers } from "@/app/api/wishlist-reservations/reservation-handlers";
import type { RouteParams } from "@/lib/api/route-kit";
import { readCurrentSession } from "@/lib/auth/session-registry/current-session";
import { giftReservations } from "@/lib/collection/wanted/gifts/reservations/gift-reservations.server";
import { checkRateLimit } from "@/lib/rate-limit";

const handlers = giftPageHandlers({
  readSession: readCurrentSession,
  reservations: giftReservations,
  spendRead: (subject) => checkRateLimit("gift-marks", subject),
  spendReserve: (subject) => checkRateLimit("gift-reserve", subject),
});

/** GET: `GiftMarks`. */
export async function GET(request: Request, { params }: RouteParams<"token">) {
  return handlers.GET(request, (await params).token);
}

/** POST: `{ "gift": "…", "copies": 1 }`. */
export async function POST(request: Request, { params }: RouteParams<"token">) {
  return handlers.POST(request, (await params).token);
}
