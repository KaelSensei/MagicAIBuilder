/**
 * The handlers of `/api/wishlist/items`, built on the ports each route gives them, so their tests run
 * the real use cases on an in-memory list.
 *
 * Collection context, HTTP edge. The list is private to the session's account, which is the only
 * player any of them names.
 *
 * @module api/wishlist/items/wanted-items-handlers
 */
import type { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import type { RouteParams } from "@/lib/api/route-kit";
import type { WantedList } from "@/lib/collection/wanted/wanted-list";
import {
  addSchema,
  changeSchema,
  cursorSchema,
  placeSchema,
  wantedItemIdSchema,
} from "@/lib/collection/wanted/wanted-request-schemas";
import {
  answer,
  asPlayer,
  done,
  invalid,
  overBudget,
  refuse,
  type SessionPort,
  type Spend,
} from "@/app/api/wishlist/wanted-route-kit";

/** What the handlers need of the app. */
export interface WantedRoutePorts extends SessionPort {
  readonly list: WantedList;
  /** The budget of what may ask Scryfall for printings. */
  readonly spendRead: Spend;
  /** The budget of the writes that ask nobody. */
  readonly spendEdit: Spend;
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
