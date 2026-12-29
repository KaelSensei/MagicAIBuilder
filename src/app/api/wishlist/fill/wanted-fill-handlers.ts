/**
 * The handlers of `/api/wishlist/fill`: the decks to choose from, and the wanted list filled from
 * what they miss (I-56 slice 2).
 *
 * Collection context, HTTP edge. The list and the decks are the session's account's.
 *
 * @module api/wishlist/fill/wanted-fill-handlers
 */
import type { NextResponse } from "next/server";
import {
  answer,
  asPlayer,
  invalid,
  overBudget,
  refuse,
  type SessionPort,
  type Spend,
} from "@/app/api/wishlist/wanted-route-kit";
import { readJsonBody } from "@/lib/api/json-body";
import { fillSchema } from "@/lib/collection/wanted/fill/fill-request-schema";
import type { WantedFill } from "@/lib/collection/wanted/fill/wanted-fill";

/** What the handlers need of the app. */
export interface WantedFillRoutePorts extends SessionPort {
  readonly fill: WantedFill;
  /** The budget of a read of one's own rows. */
  readonly spendRead: Spend;
  /** The budget of a preview or a confirmation, which may ask Scryfall for printings. */
  readonly spendFill: Spend;
}

/**
 * @returns `GET`: 200 with `{ "decks": [{ "id": "…", "name": "…" }] }`. `POST`: 200 with a
 *   `FillOutcome`, `changed` included; nothing is written on any other status.
 */
export function wantedFillHandlers(ports: WantedFillRoutePorts): {
  readonly GET: () => Promise<NextResponse>;
  readonly POST: (request: Request) => Promise<NextResponse>;
} {
  const { fill, spendFill, spendRead } = ports;
  return {
    GET: () =>
      asPlayer(ports, "GET /api/wishlist/fill", async (userId) => {
        const refused = await overBudget(spendRead, userId);
        return refused ?? answer({ decks: await fill.decks(userId) });
      }),

    POST: (request) =>
      asPlayer(ports, "POST /api/wishlist/fill", async (userId) => {
        const refused = await overBudget(spendFill, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const sent = fillSchema.safeParse(body.value);
        if (!sent.success) return invalid();

        const outcome = await fill.fill(userId, sent.data);
        return outcome.kind === "refused"
          ? refuse(outcome.why)
          : answer(outcome);
      }),
  };
}
