/**
 * The handler of `POST /api/collection/precon`, built on the ports the route
 * gives it, so its tests run the real use cases on an in-memory store.
 *
 * Collection context, HTTP edge. The player comes from the session only, and
 * the list of cards from the catalogue only.
 *
 * | Answer | When                                                                      |
 * | ------ | ------------------------------------------------------------------------- |
 * | 200    | the box is added, or taken back                                           |
 * | 400    | a body that is not a box to add or to take back                           |
 * | 401    | a guest                                                                   |
 * | 404    | a precon or a version the catalogue does not hold                         |
 * | 409    | `reason: "collection-changed"`: a count moved; or `"collection-full"`     |
 * | 413    | a body over `MAX_BODY_BYTES`                                              |
 * | 429    | more than the route's requests per minute                                 |
 * | 503    | `reason: "cards-unread"`: a new card could not be read                    |
 *
 * Every answer but 200 has written nothing.
 *
 * @module api/collection/precon/handle-precon-box
 */
import { NextResponse } from "next/server";
import type { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RateLimitDenial,
} from "@/lib/api/route-kit";
import type { CollectionImportStore } from "@/lib/collection/import/import-store";
import { boxOf, type CopyCounts } from "@/lib/collection/precon-box/box-copies";
import {
  addBox,
  takeBoxBack,
  type BoxOutcome,
} from "@/lib/collection/precon-box/box-use-cases";
import type { Catalogue } from "@/lib/precon/catalogue";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import { COLLECTION_FULL } from "@/lib/validation/collection";
import { preconBoxSchema } from "@/lib/validation/precon-box";

/** Room for the two lists of counts of the largest box, some 45 bytes a printing. */
const MAX_BODY_BYTES = 64_000;

/** What the handler needs of the app. */
export interface PreconBoxPorts {
  /** The signed-in player, or the answer that refuses a guest. */
  readonly requireAuth: () => Promise<
    | {
        readonly session: { readonly user: { readonly id: string } };
        readonly error?: never;
      }
    | { readonly session?: never; readonly error: NextResponse }
  >;
  readonly store: CollectionImportStore;
  readonly catalogue: Catalogue;
  /** Reads the cards new to the collection. */
  readonly cards: PlatformCardReader;
  /** Counts one request of a player, or refuses it for coming too soon. */
  readonly admit: (
    userId: string
  ) =>
    | { readonly allowed: true }
    | ({ readonly allowed: false } & RateLimitDenial);
}

/** @returns the `POST` handler */
export function preconBoxHandler(
  ports: PreconBoxPorts
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const auth = await ports.requireAuth();
      if (auth.error) return auth.error;
      return await boxFor(auth.session.user.id, request, ports);
    } catch (error) {
      logRouteFailure(error, "POST /api/collection/precon");
      return jsonError(500, "Failed to change the collection");
    }
  };
}

async function boxFor(
  userId: string,
  request: Request,
  ports: PreconBoxPorts
): Promise<Response> {
  const budget = ports.admit(userId);
  if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

  const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
  if (!body.ok) return body.response;
  const parsed = preconBoxSchema.safeParse(body.value);
  if (!parsed.success) return jsonError(400, "Invalid input");

  const { precon, version } = parsed.data;
  const listed = ports.catalogue.find(
    (stored) => stored.id === precon && stored.version === version
  );
  if (listed === undefined) return jsonError(404, "Unknown precon");
  return outcomeResponse(
    await writeBox(
      userId,
      { asked: parsed.data, box: boxOf(listed.cards) },
      ports
    )
  );
}

/** What the player asked for, with the box as the catalogue holds it. */
interface BoxToWrite {
  readonly asked: z.infer<typeof preconBoxSchema>;
  readonly box: CopyCounts;
}

function writeBox(
  userId: string,
  { asked, box }: BoxToWrite,
  { store, cards }: PreconBoxPorts
): Promise<BoxOutcome> {
  const write = { store, userId, box, before: asked.before };
  switch (asked.action) {
    case "add":
      return addBox({ ...write, reader: cards });
    case "take-back":
      return takeBoxBack({ ...write, now: asked.now });
    default: {
      const unknown: never = asked;
      return unknown;
    }
  }
}

function outcomeResponse(outcome: BoxOutcome): Response {
  const { status: reason } = outcome;
  switch (reason) {
    case "saved":
      return NextResponse.json({ status: reason });
    case "collection-changed":
      return jsonError(409, "The collection changed since it was read", {
        reason,
      });
    case "collection-full":
      return jsonError(409, COLLECTION_FULL, { reason });
    case "cards-unread":
      return jsonError(503, "The cards could not be read", { reason });
    default: {
      const unknown: never = reason;
      return unknown;
    }
  }
}
