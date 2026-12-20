/**
 * The platform-info HTTP answer (I-50 slice 1): reads the ids, runs the
 * platform lookup and turns its result into JSON.
 *
 * Kept out of the route module: Next.js only allows HTTP handlers and route
 * config to be exported from `route.ts`.
 *
 * @module scryfall/platform-response
 */
import "server-only";
import { NextResponse } from "next/server";
import { jsonError, retryAfterHeaders } from "@/lib/api/route-kit";
import {
  lookUpCardPlatforms,
  type PlatformReaders,
} from "./card-platform-lookup";
import { parsePlatformIds } from "./platform-ids";

/**
 * Requests one client address may send per window. A request that misses all
 * 250 ids sends ceil(250 / 75) = 4 collection requests, and one more for the
 * at most 75 printings they bring to the table (tokens, game helpers, meld
 * results; `lookUpCardPlatforms`), 500 ms apart in the Scryfall queue
 * (`ENDPOINT_SPACING_MS`): 2.5 s of the queue. Six such requests hold it 15 s
 * a minute, near the 12 s of `/api/cache/cards`'s budget of 120 fills a
 * minute at the queue's 100 ms spacing. Most related printings are tokens
 * other decks share, which the card cache serves without a request.
 */
export const PLATFORM_READS_PER_CLIENT = 6;

/** The window `PLATFORM_READS_PER_CLIENT` counts over: one minute. */
export const PLATFORM_READ_WINDOW_MS = 60_000;

/**
 * Answer platform facts for the ids on the query string.
 *
 * @param url - the request URL
 * @param readers - where printings and sets are read from
 * @returns `{ cards, missing, related }`: the facts of each printing found,
 *   the ids no printing was found for, and the facts of the printings found
 *   that the asked ones bring to the table; 400 `{ error }` when the id list
 *   is empty, holds an id that is not a Scryfall id, or names more than 250
 *   printings;
 *   503 `{ error: "scryfall-unavailable" }` with `Retry-After` while
 *   Scryfall refuses requests for its rate limit
 */
export async function platformResponse(
  url: URL,
  readers: PlatformReaders
): Promise<NextResponse> {
  const parsed = parsePlatformIds(url.searchParams);
  if (!parsed.ok) return jsonError(400, parsed.reason);

  const lookup = await lookUpCardPlatforms(parsed.ids, readers);
  switch (lookup.kind) {
    case "found":
      return NextResponse.json({
        cards: lookup.cards,
        missing: lookup.missing,
        related: lookup.related,
      });
    case "blocked": {
      const response = jsonError(503, "scryfall-unavailable");
      for (const [name, value] of Object.entries(retryAfterHeaders(lookup))) {
        response.headers.set(name, value);
      }
      return response;
    }
    default: {
      const unreachable: never = lookup;
      return unreachable;
    }
  }
}
