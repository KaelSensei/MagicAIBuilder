/**
 * The handlers of `/api/wishlist/paste` and `/api/wishlist/export`: a list pasted in, and the whole
 * list out as text (I-56 requirement 1.6).
 *
 * Collection context, HTTP edge. The list is the session's account's, which no request names. The
 * pasted text itself never comes here: the browser reads it and sends the printings it found.
 *
 * @module api/wishlist/wanted-text-handlers
 */
import type { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import type { WantedList } from "@/lib/collection/wanted/wanted-list";
import { pasteSchema } from "@/lib/collection/wanted/wanted-request-schemas";
import {
  answer,
  asPlayer,
  invalid,
  overBudget,
  refuse,
  type SessionPort,
  type Spend,
} from "./wanted-route-kit";

/** What a handler needs of the app. */
export interface WantedTextPorts extends SessionPort {
  readonly list: Pick<WantedList, "paste" | "text">;
  /** The budget of its route. */
  readonly spend: Spend;
}

/** @returns `POST`: 200 with what the paste added, or would add; nothing is added on any other status */
export function wantedPasteHandlers(ports: WantedTextPorts): {
  readonly POST: (request: Request) => Promise<NextResponse>;
} {
  return {
    POST: (request) =>
      asPlayer(ports, "POST /api/wishlist/paste", async (userId) => {
        const refused = await overBudget(ports.spend, userId);
        if (refused) return refused;
        const body = await readJsonBody(request);
        if (!body.ok) return body.response;
        const sent = pasteSchema.safeParse(body.value);
        if (!sent.success) return invalid();

        const outcome = await ports.list.paste(userId, sent.data);
        return outcome.kind === "refused"
          ? refuse(outcome.why)
          : answer(outcome);
      }),
  };
}

/** @returns `GET`: 200 with `{ "text": "…" }`, the whole list */
export function wantedExportHandlers(ports: WantedTextPorts): {
  readonly GET: () => Promise<NextResponse>;
} {
  return {
    GET: () =>
      asPlayer(ports, "GET /api/wishlist/export", async (userId) => {
        const refused = await overBudget(ports.spend, userId);
        return refused ?? answer({ text: await ports.list.text(userId) });
      }),
  };
}
