/**
 * What a giver is told about reservations, as it crosses to their browser.
 *
 * Collection context, types only. Nothing here says who reserved a card, and a mark does not say
 * whether somebody else's copy is bought or only reserved.
 *
 * @module collection/wanted/gifts/reservations/reservation-views
 */
import type { ReservationStanding } from "./reservation";

/** One of the giver's own reservations. */
export interface GiverReservation {
  readonly id: string;
  readonly copies: number;
  readonly standing: ReservationStanding;
  /** When it lapses, ISO 8601; null for one that does not hold, or holds for good. */
  readonly until: string | null;
}

/** What a gift page adds to a card somebody is buying. */
export interface GiftMark {
  /** The card, as `Gift.ref` names it. */
  readonly gift: string;
  /** The copies nobody is buying. */
  readonly open: number;
  /** The giver's own reservation of it, while it counts. */
  readonly yours: GiverReservation | null;
}

/** The marks of a whole gift page; a card without one is open. */
export interface GiftMarks {
  /** When the owner last cleared the reservations, ISO 8601. */
  readonly resetAt: string | null;
  readonly marks: readonly GiftMark[];
}

/**
 * Where the list is now: at the address the giver knows, at another, or nowhere. The new address is
 * never given: replacing the link is how an owner takes it back.
 */
export type HeldLink =
  | { readonly state: "same"; readonly path: string }
  | { readonly state: "replaced" }
  | { readonly state: "off" };

/** A reservation with its card, for a page that shows no list. */
export interface HeldCard extends GiverReservation {
  /** The card's English name. */
  readonly card: string;
  /** When it was made, ISO 8601. */
  readonly since: string;
}

/** What a giver reserved on one list. */
export interface HeldList {
  readonly link: HeldLink;
  readonly resetAt: string | null;
  /** The newest first; released ones are left out. */
  readonly reservations: readonly HeldCard[];
}
