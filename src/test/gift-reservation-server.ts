/**
 * The givers' requests of a page, answered by the real handlers over a `SharedListWorld`.
 *
 * @module test/gift-reservation-server
 */
import { http } from "msw";
import {
  giftPageHandlers,
  ownReservationsHandlers,
} from "@/app/api/wishlist-reservations/reservation-handlers";
import type { CurrentSession } from "@/lib/auth/session-registry/current-session";
import type { SharedListWorld } from "@/lib/collection/wanted/gifts/reservations/testing/reservation-world";

/** Where a gift page's reservations are read and made. */
export const PAGE = "*/api/wishlist-share/:token/reservations";
/** Where a giver's own are read. */
export const OWN = "*/api/wishlist-reservations";

/** What the server answers from, as a test sets it before each case. */
export interface ReservationScene {
  world: SharedListWorld;
  session: CurrentSession;
  /** What the pages asked, in order. */
  asked: string[];
}

/** @param scene - read at each request, so that a test may replace what is in it */
export function reservationServer(scene: ReservationScene) {
  const ports = () => ({
    readSession: async () => scene.session,
    reservations: scene.world.reservations,
  });
  const spend = async () => ({ allowed: true }) as const;
  const page = () =>
    giftPageHandlers({ ...ports(), spendRead: spend, spendReserve: spend });
  const own = () => ownReservationsHandlers({ ...ports(), spend });
  return [
    http.get(PAGE, ({ request, params }) => {
      scene.asked.push("read");
      return page().GET(request, String(params.token));
    }),
    http.post(PAGE, ({ request, params }) => {
      scene.asked.push("reserve");
      return page().POST(request, String(params.token));
    }),
    http.get(OWN, ({ request }) => own().GET(request)),
    http.patch(`${OWN}/:id`, ({ request, params }) =>
      own().PATCH(request, String(params.id))
    ),
  ];
}
