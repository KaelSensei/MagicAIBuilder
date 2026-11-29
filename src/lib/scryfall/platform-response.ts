/**
 * The platform-info HTTP answer (I-50 slice 1).
 *
 * Kept out of the route module: Next.js only allows HTTP handlers and route
 * config to be exported from `route.ts`.
 *
 * @module scryfall/platform-response
 */
import { NextResponse } from "next/server";
import {
  cardPlatformInfo,
  type CardPlatformInfo,
  type PlatformCardSource,
  type PlatformSetSource,
} from "./card-platform";

/** The most printings one request may ask for. */
export const MAX_PLATFORM_IDS = 250;

/**
 * Answer platform facts for the ids on the query string.
 *
 * @param url - the request URL
 * @param loadCard - one printing, or null when it cannot be read
 * @param lookupSet - the set's platform codes, or null when the set is unknown
 * @returns the known printings, or 400 when the id list is empty or too long
 */
export async function platformResponse(
  url: URL,
  loadCard: (id: string) => Promise<PlatformCardSource | null>,
  lookupSet: (code: string) => Promise<PlatformSetSource | null>
): Promise<NextResponse> {
  const ids = url.searchParams.getAll("id").filter((id) => id.length > 0);
  if (ids.length === 0) {
    return NextResponse.json({ error: "missing-ids" }, { status: 400 });
  }
  if (ids.length > MAX_PLATFORM_IDS) {
    return NextResponse.json({ error: "too-many-ids" }, { status: 400 });
  }

  const cards: CardPlatformInfo[] = [];
  for (const id of ids) {
    const card = await loadCard(id);
    if (card === null) continue;
    const setCode = card.set;
    const set =
      setCode === undefined || setCode === null || setCode.length === 0
        ? null
        : await lookupSet(setCode);
    const info = cardPlatformInfo(card, set);
    if (info.kind === "known") cards.push(info);
  }
  return NextResponse.json({ cards });
}
