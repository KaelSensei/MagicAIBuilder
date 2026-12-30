/**
 * The handlers of a giver's routes (I-56 slice 4): the marks of a gift page and a new reservation
 * (`/api/wishlist-share/[token]/reservations`), the giver's own reservations and their changes
 * (`/api/wishlist-reservations`). Built on the ports the routes give them, so their tests run the real
 * use cases on reservations in memory.
 *
 * Collection context, HTTP edge. A giver is an account, or a browser that sends its key. No answer
 * says who reserved a card. A signed-in owner gets the same refusal whether there are reservations or
 * not, and is counted by account, so that nobody else's requests change what they are answered.
 *
 * @module api/wishlist-reservations/reservation-handlers
 */
import type { NextResponse } from "next/server";
import { z } from "zod";
import {
  answer,
  invalid,
  overBudget,
} from "@/app/api/wishlist/wanted-route-kit";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import type { CurrentSession } from "@/lib/auth/session-registry/current-session";
import {
  GIFT_KEY_HEADER,
  isGiftKey,
} from "@/lib/collection/wanted/gifts/reservations/gift-key";
import type { GiftReservations } from "@/lib/collection/wanted/gifts/reservations/gift-reservations";
import {
  RESERVATION_CHANGES,
  type Giver,
} from "@/lib/collection/wanted/gifts/reservations/reservation";
import { hashOfSecret } from "@/lib/collection/wanted/gifts/reservations/reservation-hash";
import { MAX_WANTED_QUANTITY } from "@/lib/collection/wanted/wanted-item";
import { isMissingColumn, isMissingTable } from "@/lib/db/prisma-errors";
import { logger } from "@/lib/logger";
import { getClientIp, type RateLimitDecision } from "@/lib/rate-limit";

/** What every handler needs of the app. */
interface GiverPorts {
  readonly readSession: () => Promise<CurrentSession>;
  readonly reservations: GiftReservations;
}

/** Counts one request of an account, or of a guest's address. */
type SpendAsGiver = (subject: string) => Promise<RateLimitDecision>;

/** What the handlers of a gift page's reservations need. */
export interface GiftPagePorts extends GiverPorts {
  readonly spendRead: SpendAsGiver;
  readonly spendReserve: SpendAsGiver;
}

/** What the handlers of a giver's own reservations need. */
export interface OwnReservationsPorts extends GiverPorts {
  readonly spend: SpendAsGiver;
}

const wishSchema = z.strictObject({
  gift: z.string().min(1).max(64),
  copies: z.int().min(1).max(MAX_WANTED_QUANTITY),
});
const changeSchema = z.strictObject({ change: z.enum(RESERVATION_CHANGES) });

const REFUSED = {
  own: [403, "The list is the caller's own"],
  closed: [404, "No such gift page"],
  gone: [404, "The card is not on the page"],
  notFound: [404, "No such reservation"],
  taken: [409, "Too few copies are open"],
  limit: [409, "Too many active reservations"],
  over: [409, "The reservation no longer counts"],
} as const;

/** A refusal no cache keeps: the same address answers somebody else otherwise. */
function refuse(reason: keyof typeof REFUSED, more: object = {}): NextResponse {
  const [status, error] = REFUSED[reason];
  return answer({ error, reason, ...more }, status);
}

/** @throws when nothing says whether the session stands: an owner must not pass for a guest */
function accountOf(session: CurrentSession): string | null {
  switch (session.kind) {
    case "signed-in":
    case "password-change-due":
      return session.user.id;
    case "guest":
    case "ended":
      return null;
    case "unknown":
      throw session.cause;
    default: {
      const unhandled: never = session;
      return unhandled;
    }
  }
}

function keyHashOf(request: Request): string | null {
  const key = request.headers.get(GIFT_KEY_HEADER);
  return isGiftKey(key) ? hashOfSecret(key) : null;
}

/** @returns the body that fits the schema, or the 400 */
async function bodyOf<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<{ readonly sent: T } | { readonly refused: NextResponse }> {
  const body = await readJsonBody(request);
  if (!body.ok) return { refused: body.response };
  const parsed = schema.safeParse(body.value);
  return parsed.success ? { sent: parsed.data } : { refused: invalid() };
}

/** Knows and counts the giver, then answers, also when the store fails or is not there yet. */
async function asGiver(
  request: Request,
  {
    readSession,
    spend,
    label,
  }: Pick<GiverPorts, "readSession"> & {
    readonly spend: SpendAsGiver;
    readonly label: string;
  },
  handle: (giver: Giver) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const accountId = accountOf(await readSession());
    const refused = await overBudget(spend, accountId ?? getClientIp(request));
    if (refused) return refused;
    return await handle({ accountId, keyHash: keyHashOf(request) });
  } catch (error) {
    if (isMissingTable(error) || isMissingColumn(error)) {
      logger.warn("Gift reservations wait for their migration", label);
      return answer({ error: "Not open yet", reason: "notReady" }, 503);
    }
    logRouteFailure(error, label);
    return jsonError(500, "The gift reservations failed");
  }
}

const PAGE = "/api/wishlist-share/[token]/reservations";

/**
 * @returns `GET`: 200 with `GiftMarks`. `POST`: 200 with the `reservation`, which is the one the giver
 *   already has when they ask twice. The token comes from the address, unchecked.
 */
export function giftPageHandlers({
  readSession,
  reservations,
  spendRead,
  spendReserve,
}: GiftPagePorts): {
  readonly GET: (request: Request, token: string) => Promise<NextResponse>;
  readonly POST: (request: Request, token: string) => Promise<NextResponse>;
} {
  return {
    GET: (request, token) =>
      asGiver(
        request,
        { readSession, spend: spendRead, label: `GET ${PAGE}` },
        async (giver) => {
          const { kind, ...seen } = await reservations.marks(token, giver);
          return kind === "marks" ? answer(seen) : refuse(kind);
        }
      ),

    POST: (request, token) =>
      asGiver(
        request,
        { readSession, spend: spendReserve, label: `POST ${PAGE}` },
        async (giver) => {
          // Without either, the giver could never find the reservation again.
          if (giver.accountId === null && giver.keyHash === null) {
            return invalid();
          }
          const body = await bodyOf(request, wishSchema);
          if ("refused" in body) return body.refused;
          const outcome = await reservations.reserve(token, giver, body.sent);
          const { kind, ...rest } = outcome;
          return kind === "reserved" ? answer(rest) : refuse(kind, rest);
        }
      ),
  };
}

/**
 * @returns `GET`: 200 with the giver's `lists` (`HeldList`). `PATCH`: 200 with the `reservation` as it
 *   is afterwards. The id comes from the address, unchecked.
 */
export function ownReservationsHandlers({
  readSession,
  reservations,
  spend,
}: OwnReservationsPorts): {
  readonly GET: (request: Request) => Promise<NextResponse>;
  readonly PATCH: (request: Request, id: string) => Promise<NextResponse>;
} {
  return {
    GET: (request) =>
      asGiver(
        request,
        { readSession, spend, label: "GET /api/wishlist-reservations" },
        async (giver) => answer({ lists: await reservations.held(giver) })
      ),

    PATCH: (request, id) =>
      asGiver(
        request,
        { readSession, spend, label: "PATCH /api/wishlist-reservations/[id]" },
        async (giver) => {
          const body = await bodyOf(request, changeSchema);
          if ("refused" in body) return body.refused;
          const outcome = await reservations.change(
            id,
            giver,
            body.sent.change
          );
          const { kind, ...rest } = outcome;
          return kind === "changed" ? answer(rest) : refuse(kind, rest);
        }
      ),
  };
}
