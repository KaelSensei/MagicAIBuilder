/**
 * What somebody who shops from a gift page does (I-56 requirements 4.1 to 4.11): sees what is being
 * bought, says that they are buying a card, and marks it bought, keeps it longer or gives it up.
 *
 * Collection context, application. The list's owner, signed in, is refused before any reservation is
 * read, so that no answer, nor the time it takes, depends on there being some (requirement 4.6). A
 * number of copies is only given while the list is held, so two givers cannot take the same one.
 *
 * @module collection/wanted/gifts/reservations/gift-reservations
 */
import { giftRef } from "@/lib/collection/wanted/gifts/gift-ref";
import type { GiftSettingsStore } from "@/lib/collection/wanted/gifts/gift-settings-store";
import { isShareToken } from "@/lib/share-link";
import type {
  GiftReservationStore,
  OpenGift,
  ReservationBoard,
  ReservationDesk,
  StoredReservation,
} from "./gift-reservation-store";
import { giverView, heldLists } from "./held-lists";
import {
  changedBy,
  isGiversOwn,
  MAX_ACTIVE_PER_LIST,
  openCopies,
  standingOf,
  takesCopies,
  type Giver,
  type ReservationChange,
  type ReservationStanding,
} from "./reservation";
import { hashOfSecret } from "./reservation-hash";
import type {
  GiftMark,
  GiftMarks,
  GiverReservation,
  HeldList,
} from "./reservation-views";

/** `closed`: the link opens nothing. `own`: the list is the caller's, who is told nothing else. */
export type NoAccess = { readonly kind: "closed" } | { readonly kind: "own" };

export type MarksOutcome = ({ readonly kind: "marks" } & GiftMarks) | NoAccess;

/** The card and the copies a giver takes. */
export interface GiftWish {
  /** The card, as `Gift.ref` names it. */
  readonly gift: string;
  /** From 1. */
  readonly copies: number;
}

export type ReserveOutcome =
  | {
      readonly kind: "reserved";
      readonly reservation: GiverReservation;
      /** What finds it again: the giver's account, or the key their browser keeps. */
      readonly keptBy: "account" | "browser";
    }
  /** Fewer copies are open than asked for: somebody was faster. */
  | { readonly kind: "taken"; readonly open: number }
  /** The giver has `MAX_ACTIVE_PER_LIST` active ones on this list. */
  | { readonly kind: "limit" }
  /** The card is no longer on the page. */
  | { readonly kind: "gone" }
  | NoAccess;

export type ChangeReservationOutcome =
  | { readonly kind: "changed"; readonly reservation: GiverReservation }
  /** It no longer counts, for the reason `standing` gives, and cannot be brought back. */
  | { readonly kind: "over"; readonly standing: ReservationStanding }
  /** None of this giver's, whether it exists or not. */
  | { readonly kind: "notFound" };

/** The use cases. Each rejects when the store fails. */
export interface GiftReservations {
  readonly marks: (token: string, giver: Giver) => Promise<MarksOutcome>;
  /** Asked twice, gives the reservation the giver already has on the card. */
  readonly reserve: (
    token: string,
    giver: Giver,
    wish: GiftWish
  ) => Promise<ReserveOutcome>;
  readonly change: (
    id: string,
    giver: Giver,
    change: ReservationChange
  ) => Promise<ChangeReservationOutcome>;
  readonly held: (giver: Giver) => Promise<readonly HeldList[]>;
}

/** What the use cases need. */
export interface GiftReservationsPorts {
  readonly settings: Pick<GiftSettingsStore, "behind">;
  readonly store: GiftReservationStore;
  readonly now: () => Date;
}

/** The reservations of a board that keep copies now. */
const standing = ({ made, list }: ReservationBoard, now: Date) =>
  made.filter((one) =>
    takesCopies(standingOf(one, { round: list.round, now }))
  );

const ofGift = (made: readonly StoredReservation[], { id }: OpenGift) =>
  made.filter(({ giftId }) => giftId === id);

function marksOf(
  board: ReservationBoard,
  { token, giver, now }: { token: string; giver: Giver; now: Date }
): readonly GiftMark[] {
  const live = standing(board, now);
  return board.gifts.flatMap((gift) => {
    const made = ofGift(live, gift);
    if (made.length === 0) return [];
    const mine = made.find((one) => isGiversOwn(one, giver));
    return [
      {
        gift: giftRef(token, gift.id),
        open: openCopies(gift.copies, made, { round: board.list.round, now }),
        yours: mine ? giverView(mine, board.list, now) : null,
      },
    ];
  });
}

/** Reserves on a list that is held. */
async function reserveAt(
  desk: ReservationDesk,
  {
    token,
    giver,
    wish,
    now,
  }: { token: string; giver: Giver; wish: GiftWish; now: Date }
): Promise<ReserveOutcome> {
  const gift = desk.gifts.find(({ id }) => giftRef(token, id) === wish.gift);
  if (!gift) return { kind: "gone" };

  const reserved = (one: StoredReservation): ReserveOutcome => ({
    kind: "reserved",
    reservation: giverView(one, desk.list, now),
    keptBy: one.reserverId === null ? "browser" : "account",
  });
  const live = standing(desk, now);
  const mine = live.filter((one) => isGiversOwn(one, giver));
  const already = ofGift(mine, gift)[0];
  if (already) return reserved(already);
  const moment = { round: desk.list.round, now };
  const open = openCopies(gift.copies, ofGift(live, gift), moment);
  if (wish.copies > open) return { kind: "taken", open };
  const active = mine.filter(({ state }) => state === "active");
  if (active.length >= MAX_ACTIVE_PER_LIST) return { kind: "limit" };

  const made = await desk.add({
    giftId: gift.id,
    cardName: gift.cardName,
    copies: wish.copies,
    // An account is enough to find it again, on any browser: its key is not kept.
    reserverId: giver.accountId,
    keyHash: giver.accountId === null ? giver.keyHash : null,
    linkHash: hashOfSecret(token),
    createdAt: now,
  });
  return made ? reserved(made) : { kind: "gone" };
}

export function makeGiftReservations({
  settings,
  store,
  now,
}: GiftReservationsPorts): GiftReservations {
  /** Why a giver gets nothing from this link, or null. Reads no reservation. */
  async function refused(
    token: string,
    giver: Giver
  ): Promise<NoAccess | null> {
    const list = isShareToken(token) ? await settings.behind(token) : null;
    if (!list) return { kind: "closed" };
    return list.ownerId === giver.accountId ? { kind: "own" } : null;
  }

  return {
    async marks(token, giver) {
      const no = await refused(token, giver);
      if (no) return no;
      const board = await store.read(token);
      if (!board) return { kind: "closed" };
      return {
        kind: "marks",
        resetAt: board.list.resetAt?.toISOString() ?? null,
        marks: marksOf(board, { token, giver, now: now() }),
      };
    },

    async reserve(token, giver, wish) {
      const no = await refused(token, giver);
      if (no) return no;
      const outcome = await store.atList(token, (desk) =>
        reserveAt(desk, { token, giver, wish, now: now() })
      );
      return outcome ?? { kind: "closed" };
    },

    async change(id, giver, change) {
      const outcome = await store.atReservation(
        id,
        giver,
        async (desk, { list, reservation }) => {
          const at = now();
          const before = standingOf(reservation, {
            round: list.round,
            now: at,
          });
          const update = changedBy(change, before, at);
          if (!update) return { kind: "over", standing: before } as const;
          await desk.update(id, update);
          const after = { ...reservation, ...update };
          return {
            kind: "changed",
            reservation: giverView(after, list, at),
          } as const;
        }
      );
      return outcome ?? { kind: "notFound" };
    },

    held: async (giver) => heldLists(await store.heldBy(giver), now()),
  };
}
