/**
 * The handlers of `/api/wishlist/items`, built on the ports each route gives them, so their tests run
 * the real use cases on an in-memory list.
 *
 * Collection context, HTTP edge. The list is private to the session's account, which is the only
 * player any of them names. A refusal carries a `reason` the page has words for; `error` is English
 * and never shown.
 *
 * @module api/wishlist/items/wanted-items-handlers
 */
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import type {
  ChangeOutcome,
  WantedList,
} from "@/lib/collection/wanted/wanted-list";
import {
  addSchema,
  changeSchema,
  cursorSchema,
  placeSchema,
  wantedItemIdSchema,
} from "@/lib/collection/wanted/wanted-request-schemas";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { logger } from "@/lib/logger";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** Counts one request of an account against a budget. */
type Spend = (userId: string) => Promise<RateLimitDecision>;

/** What the handlers need of the app. */
export interface WantedRoutePorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  readonly list: WantedList;
  /** The budget of what may ask Scryfall for printings. */
  readonly spendRead: Spend;
  /** The budget of the writes that ask nobody. */
  readonly spendEdit: Spend;
}

type Refusal = Extract<ChangeOutcome, { readonly kind: "refused" }>["why"];

const REFUSED: Readonly<Record<Refusal, readonly [number, string]>> = {
  gone: [404, "No such printing on paper"],
  notFound: [404, "No such item"],
  unknown: [424, "Scryfall gave no answer"],
  sameWish: [409, "Another item says the same"],
  otherCard: [409, "The printing is another card's"],
  busy: [409, "The item keeps changing"],
};

function refuse(reason: Refusal): NextResponse {
  const [status, message] = REFUSED[reason];
  return jsonError(status, message, { reason });
}

const answer = (body: object, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

const done = () => new NextResponse(null, { status: 204 });

const invalid = () => jsonError(400, "Invalid request");

/** Runs a handler for the signed-in player, and answers for a list that fails or does not exist yet. */
async function asPlayer(
  { requireAuth }: Pick<WantedRoutePorts, "requireAuth">,
  label: string,
  handle: (userId: string) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    return await handle(auth.session.user.id);
  } catch (error) {
    if (isMissingTable(error)) {
      logger.warn("The wanted list waits for its migration", label);
      return jsonError(503, "The wanted list is not open yet", {
        reason: "notReady",
      });
    }
    logRouteFailure(error, label);
    return jsonError(500, "The wanted list failed");
  }
}

/** @returns the 429 of a spent budget, or null */
async function overBudget(
  spend: Spend,
  userId: string
): Promise<NextResponse | null> {
  const budget = await spend(userId);
  return budget.allowed ? null : rateLimitResponse(budget, "Too many requests");
}

/** @returns `GET`: 200 with a part of the list. `POST`: 201 with the item added, 200 with the one listed. */
export function wantedItemsHandlers(
  ports: Omit<WantedRoutePorts, "spendEdit">
): {
  readonly GET: (request: Request) => Promise<NextResponse>;
  readonly POST: (request: Request) => Promise<NextResponse>;
} {
  const { list, spendRead } = ports;
  return {
    GET: (request) =>
      asPlayer(ports, "GET /api/wishlist/items", async (userId) => {
        const refused = await overBudget(spendRead, userId);
        if (refused) return refused;
        const after = cursorSchema
          .nullable()
          .safeParse(new URL(request.url).searchParams.get("after"));
        return after.success
          ? answer(await list.read(userId, after.data))
          : invalid();
      }),

    POST: (request) =>
      asPlayer(ports, "POST /api/wishlist/items", async (userId) => {
        const refused = await overBudget(spendRead, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const sent = addSchema.safeParse(body.value);
        if (!sent.success) return invalid();

        const outcome = await list.add(userId, sent.data);
        if (outcome.kind === "refused") return refuse(outcome.why);
        return answer(outcome, outcome.kind === "added" ? 201 : 200);
      }),
  };
}

/** @returns `PATCH`: 200 with the item changed. `DELETE`: 204, whether or not the item was there. */
export function wantedItemHandlers(ports: WantedRoutePorts): {
  readonly PATCH: (
    request: Request,
    context: RouteParams<"id">
  ) => Promise<NextResponse>;
  readonly DELETE: (
    request: Request,
    context: RouteParams<"id">
  ) => Promise<NextResponse>;
} {
  const { list, spendEdit, spendRead } = ports;
  return {
    PATCH: (request, { params }) =>
      asPlayer(ports, "PATCH /api/wishlist/items/[id]", async (userId) => {
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const change = changeSchema.safeParse(body.value);
        if (!change.success) return invalid();
        const refused = await overBudget(
          change.data.scryfallId === undefined ? spendEdit : spendRead,
          userId
        );
        if (refused) return refused;
        const id = wantedItemIdSchema.safeParse((await params).id);
        if (!id.success) return refuse("notFound");

        const outcome = await list.change(userId, id.data, change.data);
        return outcome.kind === "refused"
          ? refuse(outcome.why)
          : answer(outcome);
      }),

    DELETE: (_request, { params }) =>
      asPlayer(ports, "DELETE /api/wishlist/items/[id]", async (userId) => {
        const refused = await overBudget(spendEdit, userId);
        if (refused) return refused;
        const id = wantedItemIdSchema.safeParse((await params).id);
        if (id.success) await list.remove(userId, id.data);
        return done();
      }),
  };
}

/** @returns `PUT`: 204 once the item is right after the other, or first. */
export function wantedPlaceHandlers(
  ports: Omit<WantedRoutePorts, "spendRead">
): {
  readonly PUT: (
    request: Request,
    context: RouteParams<"id">
  ) => Promise<NextResponse>;
} {
  const { list, spendEdit } = ports;
  return {
    PUT: (request, { params }) =>
      asPlayer(ports, "PUT /api/wishlist/items/[id]/place", async (userId) => {
        const refused = await overBudget(spendEdit, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const place = placeSchema.safeParse(body.value);
        if (!place.success) return invalid();
        const id = wantedItemIdSchema.safeParse((await params).id);

        const isPlaced =
          id.success && (await list.place(userId, id.data, place.data.after));
        return isPlaced ? done() : refuse("notFound");
      }),
  };
}
