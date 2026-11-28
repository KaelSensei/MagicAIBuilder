/**
 * `GET /api/cards/platform?id=` — platform facts for up to 250 printings
 * (I-50 slice 1). Read-only. Set codes are reused for 24 hours.
 *
 * @module api/cards/platform
 */
import { NextResponse } from "next/server";
import { httpGet } from "@/lib/http";
import { isRecord } from "@/lib/guards";
import { logger } from "@/lib/logger";
import {
  cardPlatformInfo,
  rememberSetCodes,
  type CardPlatformInfo,
  type PlatformCardSource,
  type PlatformSetSource,
} from "@/lib/scryfall/card-platform";
import { getCardById } from "@/lib/scryfall/client";
import { SCRYFALL_API } from "@/lib/scryfall/constants";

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

/** Platform facts for the requested printings. */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    return await platformResponse(new URL(request.url), loadScryfallCard, lookupSet);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/cards/platform"
    );
    return NextResponse.json({ error: "platform-unavailable" }, { status: 500 });
  }
}

const lookupSet = rememberSetCodes(loadSet, () => Date.now());

async function loadScryfallCard(id: string): Promise<PlatformCardSource | null> {
  try {
    const card = await getCardById(id);
    return {
      id: card.id,
      oracle_id: card.oracle_id,
      set: card.set,
      collector_number: card.collector_number,
      games: card.games,
      arena_id: card.arena_id,
      mtgo_id: card.mtgo_id,
      artist: card.artist,
      layout: card.layout,
      legalities: card.legalities,
    };
  } catch {
    return null;
  }
}

async function loadSet(code: string): Promise<PlatformSetSource | null> {
  try {
    const response = await httpGet(`${SCRYFALL_API}/sets/${encodeURIComponent(code)}`);
    const body: unknown = await response.json();
    return readSet(body);
  } catch {
    return null;
  }
}

function readSet(value: unknown): PlatformSetSource | null {
  if (!isRecord(value) || typeof value.code !== "string" || value.code.length === 0) return null;
  return {
    code: value.code,
    arena_code: typeof value.arena_code === "string" ? value.arena_code : null,
    mtgo_code: typeof value.mtgo_code === "string" ? value.mtgo_code : null,
  };
}
