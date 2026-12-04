/**
 * An MSW handler for `GET /api/cards/platform` (I-50 slice 1) that answers
 * as the route does: it runs the route's own answer, `platformResponse`, over
 * the in-memory printing and set readers. A browser test of a page or client
 * that reads platform facts gets the route's real status codes and JSON
 * shape without a server, Prisma or Scryfall.
 *
 * Test-only. Each request is recorded, so a test can check how the browser
 * batched its ids.
 *
 * @module scryfall/testing/platform-route-handler
 */
import { http, type HttpHandler } from "msw";
import type {
  PlatformCardSource,
  PlatformSetSource,
} from "@/lib/scryfall/card-platform";
import { platformResponse } from "@/lib/scryfall/platform-response";
import {
  inMemoryPlatformCards,
  inMemoryPlatformSets,
} from "./in-memory-platform-readers";

/** The route handler, and the id list of each request it answered. */
export interface PlatformRouteStandIn {
  readonly handler: HttpHandler;
  /** The `id` values of each request, in the order the requests arrived. */
  readonly requests: readonly (readonly string[])[];
}

/**
 * @param printings - the printings the route can read; any other id is
 *   answered as missing
 * @param sets - the sets the route can read their Arena and Magic Online
 *   codes from; none by default, so every printing's platform set codes are
 *   null
 * @returns the handler and its request log
 */
export function platformRouteStandIn(
  printings: readonly PlatformCardSource[],
  sets: readonly PlatformSetSource[] = []
): PlatformRouteStandIn {
  const requests: (readonly string[])[] = [];
  const handler = http.get("*/api/cards/platform", ({ request }) => {
    const url = new URL(request.url);
    requests.push(url.searchParams.getAll("id"));
    return platformResponse(url, {
      cards: inMemoryPlatformCards(printings),
      sets: inMemoryPlatformSets(sets),
    });
  });
  return { handler, requests };
}
