/**
 * A giver's word that they are buying a card of somebody's wanted list: when it holds, how many
 * copies it takes, and what its giver may still do with it (I-56 requirements 4.1, 4.4, 4.5 and 4.8).
 *
 * Collection context, domain: pure. Nothing is ever swept: how a reservation stands is worked out
 * when it is read, from what is stored and the time given.
 *
 * Not built: "fulfilled", which waits for the owner to be able to say that a card was received.
 *
 * @module collection/wanted/gifts/reservations/reservation
 */

/** How long a reservation holds without a sign of life (decision D-44). */
export const RESERVATION_DAYS = 30;

/** The most reservations one giver may have active on one list; those marked bought do not count. */
export const MAX_ACTIVE_PER_LIST = 10;

/** What a giver said last. */
export const RESERVATION_STATES = ["active", "bought", "released"] as const;
export type ReservationState = (typeof RESERVATION_STATES)[number];

/** What a giver asks of a reservation they made. */
export const RESERVATION_CHANGES = ["bought", "release", "renew"] as const;
export type ReservationChange = (typeof RESERVATION_CHANGES)[number];

/**
 * What a reservation amounts to now. Only `active` and `bought` take copies. `lapsed`: its days are
 * over. `void`: its card was removed or closed to gifts. `reset`: the owner cleared the list.
 */
export type ReservationStanding =
  ReservationState | "lapsed" | "void" | "reset";

/** What is known of a reservation and its card. */
export interface ReservationFacts {
  readonly state: ReservationState;
  readonly copies: number;
  /** The list's round when it was made. */
  readonly round: number;
  /** Whether its card is still on the list and open to gifts. */
  readonly isOnThePage: boolean;
  readonly createdAt: Date;
  readonly renewedAt: Date | null;
}

/** What a reservation is judged by. */
export interface ReservationMoment {
  /** How many times the owner cleared the reservations. A count, so that no two clocks are compared. */
  readonly round: number;
  readonly now: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** @returns when it lapses, unless it is renewed or marked bought before */
export function heldUntil({
  createdAt,
  renewedAt,
}: Pick<ReservationFacts, "createdAt" | "renewedAt">): Date {
  const from = renewedAt ?? createdAt;
  return new Date(from.getTime() + RESERVATION_DAYS * DAY_MS);
}

/** How a reservation stands. A cleared list outranks a card that left it, as it says more. */
export function standingOf(
  reservation: ReservationFacts,
  { round, now }: ReservationMoment
): ReservationStanding {
  if (reservation.state === "released") return "released";
  if (reservation.round !== round) return "reset";
  if (!reservation.isOnThePage) return "void";
  if (reservation.state === "bought") return "bought";
  return now < heldUntil(reservation) ? "active" : "lapsed";
}

/** Whether a reservation that stands so keeps its copies from others. */
export const takesCopies = (
  standing: ReservationStanding
): standing is "active" | "bought" =>
  standing === "active" || standing === "bought";

/**
 * @param wanted - the copies the owner asks for now
 * @param made - every reservation of that card
 * @returns the copies nobody is buying; none when the owner lowered the number below what is taken
 */
export function openCopies(
  wanted: number,
  made: readonly ReservationFacts[],
  moment: ReservationMoment
): number {
  const taken = made
    .filter((one) => takesCopies(standingOf(one, moment)))
    .reduce((sum, { copies }) => sum + copies, 0);
  return Math.max(0, wanted - taken);
}

/** Who made a reservation, as it is stored: an account, or the hash of a browser's key. */
export interface ReservationMaker {
  readonly reserverId: string | null;
  readonly keyHash: string | null;
}

/** Who is asking. Both are set for a signed-in giver whose browser also keeps a key. */
export interface Giver {
  readonly accountId: string | null;
  readonly keyHash: string | null;
}

/** Whether the giver made it. One whose account was deleted is nobody's, and runs to its end. */
export function isGiversOwn(maker: ReservationMaker, giver: Giver): boolean {
  return (
    (maker.reserverId !== null && maker.reserverId === giver.accountId) ||
    (maker.keyHash !== null && maker.keyHash === giver.keyHash)
  );
}

/** What a change writes. */
export interface ReservationUpdate {
  readonly state?: ReservationState;
  readonly renewedAt?: Date;
}

/**
 * @returns what to write, empty when there is nothing to change, or null when the reservation no
 *   longer counts: its copies may be somebody else's by now, so it is reserved anew
 */
export function changedBy(
  change: ReservationChange,
  standing: ReservationStanding,
  now: Date
): ReservationUpdate | null {
  if (change === "release")
    return standing === "released" ? {} : { state: "released" };
  if (standing === "bought") return {};
  if (standing !== "active") return null;
  return change === "bought" ? { state: "bought" } : { renewedAt: now };
}
