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
import { rememberSetCodes, type PlatformCardSource, type PlatformSetSource } from "@/lib/scryfall/card-platform";
import { platformResponse } from "@/lib/scryfall/platform-response";
import { getCardById } from "@/lib/scryfall/client";
import { SCRYFALL_API } from "@/lib/scryfall/constants";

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
