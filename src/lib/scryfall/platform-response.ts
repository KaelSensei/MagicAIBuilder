/**
 * The platform-info HTTP answer (I-50 slice 1): reads the ids, runs the
 * platform lookup and turns its result into JSON.
 *
 * Kept out of the route module: Next.js only allows HTTP handlers and route
 * config to be exported from `route.ts`.
 *
 * @module scryfall/platform-response
 */
import { NextResponse } from "next/server";
import {
  lookUpCardPlatforms,
  type PlatformReaders,
} from "./card-platform-lookup";

/** The most printings one request may ask for. */
export const MAX_PLATFORM_IDS = 250;

/**
 * Answer platform facts for the ids on the query string.
 *
 * @param url - the request URL
 * @param readers - where printings and sets are read from
 * @returns the known printings, or 400 when the id list is empty or too long
 */
export async function platformResponse(
  url: URL,
  readers: PlatformReaders
): Promise<NextResponse> {
  const ids = url.searchParams.getAll("id").filter((id) => id.length > 0);
  if (ids.length === 0) {
    return NextResponse.json({ error: "missing-ids" }, { status: 400 });
  }
  if (ids.length > MAX_PLATFORM_IDS) {
    return NextResponse.json({ error: "too-many-ids" }, { status: 400 });
  }

  const lookup = await lookUpCardPlatforms(ids, readers);
  return NextResponse.json({ cards: lookup.cards });
}
