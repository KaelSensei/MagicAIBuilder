/**
 * What a giver's browser asks of the reservations (I-56 slice 4).
 *
 * Collection context, browser only. The browser's key goes in a header, never in an address. No
 * answer in time, or one of another shape, is `failed`: whether the change was made is not known.
 *
 * @module collection/wanted/gifts/reservations/reservation-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isRecord } from "@/lib/guards";
import { GIFT_KEY_HEADER } from "./gift-key";
import type { GiftWish } from "./gift-reservations";
import type { ReservationChange } from "./reservation";
import type {
  GiftMarks,
  GiverReservation,
  HeldList,
} from "./reservation-views";

const REASONS = [
  "own",
  "closed",
  "gone",
  "taken",
  "limit",
  "over",
  "notFound",
  "notReady",
] as const;

/** Why the server refused, `failed` when it is not known. */
export type ReservationRefusal =
  (typeof REASONS)[number] | "tooMany" | "failed";

/** A request that was not done. */
export interface ReservationRefused {
  readonly kind: "refused";
  readonly why: ReservationRefusal;
  /** The copies nobody is buying, for `taken`. */
  readonly open: number;
}

/** A reservation as it is now. */
export interface ReservationDone {
  readonly kind: "done";
  readonly reservation: GiverReservation;
}

/** The reservations could not be read. */
export class ReservationsUnread extends Error {
  constructor(readonly why: ReservationRefusal) {
    super(`The reservations were not read: ${why}`);
    this.name = "ReservationsUnread";
  }
}

async function refusalOf(response: Response): Promise<ReservationRefused> {
  const body: unknown = await response.json().catch(() => null);
  const said = isRecord(body) ? body : {};
  const why =
    response.status === 429
      ? "tooMany"
      : (REASONS.find((known) => known === said.reason) ?? "failed");
  const open = typeof said.open === "number" ? said.open : 0;
  return { kind: "refused", why, open };
}

async function send<Answer extends object>(
  url: string,
  {
    key,
    method = "GET",
    body,
  }: {
    readonly key: string | null;
    readonly method?: string;
    readonly body?: object;
  },
  isAnswer: (value: unknown) => value is Answer
): Promise<Answer | ReservationRefused> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch(url, {
        method,
        signal,
        cache: "no-store",
        headers: {
          ...(key !== null && { [GIFT_KEY_HEADER]: key }),
          ...(body && { "Content-Type": "application/json" }),
        },
        ...(body && { body: JSON.stringify(body) }),
      });
      if (!response.ok) return refusalOf(response);
      const answer: unknown = await response.json();
      return isAnswer(answer)
        ? answer
        : { kind: "refused", why: "failed", open: 0 };
    });
  } catch {
    return { kind: "refused", why: "failed", open: 0 };
  }
}

// The routes and the page are deployed together: the shape is checked, not each field.
const isMarks = (body: unknown): body is GiftMarks =>
  isRecord(body) && Array.isArray(body.marks);
const isHeld = (
  body: unknown
): body is { readonly lists: readonly HeldList[] } =>
  isRecord(body) && Array.isArray(body.lists);
const isChanged = (
  body: unknown
): body is { readonly reservation: GiverReservation } =>
  isRecord(body) && isRecord(body.reservation);
const isReserved = (
  body: unknown
): body is {
  readonly reservation: GiverReservation;
  readonly keptBy: "account" | "browser";
} => isChanged(body) && "keptBy" in body;

const pageOf = (token: string) =>
  `/api/wishlist-share/${encodeURIComponent(token)}/reservations`;
const OWN = "/api/wishlist-reservations";

/** @throws `ReservationsUnread`, which says why */
export async function fetchGiftMarks(
  token: string,
  key: string | null
): Promise<GiftMarks> {
  const answer = await send(pageOf(token), { key }, isMarks);
  if ("kind" in answer) throw new ReservationsUnread(answer.why);
  return answer;
}

/** @throws `ReservationsUnread`, which says why */
export async function fetchHeldLists(
  key: string | null
): Promise<readonly HeldList[]> {
  const answer = await send(OWN, { key }, isHeld);
  if ("kind" in answer) throw new ReservationsUnread(answer.why);
  return answer.lists;
}

/** Reserves copies of a card; sent again, it gives the same reservation. */
export async function reserveGift(
  token: string,
  key: string,
  wish: GiftWish
): Promise<
  | (ReservationDone & { readonly keptBy: "account" | "browser" })
  | ReservationRefused
> {
  const answer = await send(
    pageOf(token),
    { key, method: "POST", body: wish },
    isReserved
  );
  return "kind" in answer ? answer : { kind: "done", ...answer };
}

/** Marks a reservation bought, keeps it longer or gives it up. */
export async function changeReservation(
  id: string,
  key: string | null,
  change: ReservationChange
): Promise<ReservationDone | ReservationRefused> {
  const answer = await send(
    `${OWN}/${encodeURIComponent(id)}`,
    { key, method: "PATCH", body: { change } },
    isChanged
  );
  return "kind" in answer ? answer : { kind: "done", ...answer };
}
