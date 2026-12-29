/**
 * What a giver reads about their own reservations, list by list (I-56 requirements 4.3 and 4.8), also once the
 * list's page is closed to them.
 *
 * Collection context, application: pure.
 *
 * @module collection/wanted/gifts/reservations/held-lists
 */
import type {
  HeldReservation,
  ReservedList,
  StoredReservation,
} from "./gift-reservation-store";
import { heldUntil, standingOf } from "./reservation";
import { hashOfSecret } from "./reservation-hash";
import type { GiverReservation, HeldLink, HeldList } from "./reservation-views";

/** One of the giver's own reservations, as they read it. */
export function giverView(
  reservation: StoredReservation,
  list: Pick<ReservedList, "round">,
  now: Date
): GiverReservation {
  const standing = standingOf(reservation, { round: list.round, now });
  return {
    id: reservation.id,
    copies: reservation.copies,
    standing,
    until: standing === "active" ? heldUntil(reservation).toISOString() : null,
  };
}

function linkOf(
  { token }: ReservedList,
  reservations: readonly StoredReservation[]
): HeldLink {
  if (token === null) return { state: "off" };
  const present = hashOfSecret(token);
  return reservations.some(({ linkHash }) => linkHash === present)
    ? { state: "same", path: `/wishlist/${token}` }
    : { state: "replaced" };
}

/** @param held - the newest first; the lists come in the order of their newest */
export function heldLists(
  held: readonly HeldReservation[],
  now: Date
): readonly HeldList[] {
  const byList = Map.groupBy(held, ({ list }) => list.id);
  return [...byList.values()].flatMap((ofList) => {
    const list = ofList[0]?.list;
    if (!list) return [];
    const reservations = ofList.map(({ reservation }) => reservation);
    return [
      {
        link: linkOf(list, reservations),
        resetAt: list.resetAt?.toISOString() ?? null,
        reservations: reservations.map((one) => ({
          ...giverView(one, list, now),
          card: one.cardName,
          since: one.createdAt.toISOString(),
        })),
      },
    ];
  });
}
