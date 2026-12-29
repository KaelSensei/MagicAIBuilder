/**
 * The port gift reservations are kept behind (I-56 slice 4).
 *
 * Collection context, application, types only. `prisma-gift-reservation-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-gift-reservation-store.ts` the fake; both pass the contract in
 * `testing/gift-reservation-store-contract.ts`.
 *
 * Givers alone go through this port. The owner's side never reads it (requirement 4.4): what they do
 * to their list is judged when a giver reads.
 *
 * @module collection/wanted/gifts/reservations/gift-reservation-store
 */
import type {
  Giver,
  ReservationFacts,
  ReservationMaker,
  ReservationUpdate,
} from "./reservation";

/** The most reservations read for one giver, the newest first. */
export const MAX_HELD = 200;

/** The list the reservations are for. */
export interface ReservedList {
  readonly id: string;
  /** Never to leave the server. */
  readonly ownerId: string;
  /** The link's token while it is on. */
  readonly token: string | null;
  /** How many times the owner cleared the reservations. */
  readonly round: number;
  /** When they last did. */
  readonly resetAt: Date | null;
}

/** A card of the list that is open to gifts. */
export interface OpenGift {
  readonly id: string;
  readonly cardName: string;
  readonly copies: number;
}

/** A reservation as it is stored. */
export interface StoredReservation extends ReservationFacts, ReservationMaker {
  readonly id: string;
  /** The wanted item, or null once its owner removed it. */
  readonly giftId: string | null;
  /** Kept with the reservation, so that its giver still reads which card it was. */
  readonly cardName: string;
  /** The hash of the link's token it was made under. */
  readonly linkHash: string;
}

/** A reservation to store, active. */
export interface NewReservation extends ReservationMaker {
  readonly giftId: string;
  readonly cardName: string;
  readonly copies: number;
  readonly linkHash: string;
  readonly createdAt: Date;
}

/** A list, its cards open to gifts, and the reservations of its present round, released ones left out. */
export interface ReservationBoard {
  readonly list: ReservedList;
  readonly gifts: readonly OpenGift[];
  readonly made: readonly StoredReservation[];
}

/** A board nobody else reserves on until the work is done. */
export interface ReservationDesk extends ReservationBoard {
  /** @returns null when the card has just been removed or closed to gifts */
  readonly add: (wish: NewReservation) => Promise<StoredReservation | null>;
  readonly update: (id: string, change: ReservationUpdate) => Promise<void>;
}

/** One of a giver's reservations, with the list it is for. */
export interface HeldReservation {
  readonly list: ReservedList;
  readonly reservation: StoredReservation;
}

/** Where the reservations are kept. Every call rejects when the store fails. */
export interface GiftReservationStore {
  /** @returns the board of the list whose link is on under this token, or null */
  readonly read: (token: string) => Promise<ReservationBoard | null>;
  /**
   * Runs `work` alone on the list whose link is on under this token: two givers take turns, and
   * what `work` reads stays true until what it writes is stored. Nothing is stored when it throws.
   *
   * @returns what `work` returns, or null when the link opens nothing
   */
  readonly atList: <T>(
    token: string,
    work: (desk: ReservationDesk) => Promise<T>
  ) => Promise<T | null>;
  /**
   * The same on the list of a reservation of this giver, its link on or not.
   *
   * @returns null for one that is not theirs, and for one on a list of their own
   */
  readonly atReservation: <T>(
    id: string,
    giver: Giver,
    work: (desk: ReservationDesk, held: HeldReservation) => Promise<T>
  ) => Promise<T | null>;
  /**
   * @returns the giver's reservations, the newest first, `MAX_HELD` at most: not those they
   *   released, nor any on a list of their own
   */
  readonly heldBy: (giver: Giver) => Promise<readonly HeldReservation[]>;
}
