/**
 * `GET /api/cards/platform?id=` — platform facts for up to 250 printings
 * (I-50 slice 1). Read-only. Printings are read through the shared card
 * cache; set codes come from one sets list, reused for 24 hours.
 *
 * @module api/cards/platform
 */
import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { platformResponse } from "@/lib/scryfall/platform-response";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { platformSetsFromScryfall } from "@/lib/scryfall/platform-set-reader";

/** Platform facts for the requested printings. */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    return await platformResponse(new URL(request.url), {
      cards: platformCardsFromCache,
      sets: platformSetsFromScryfall,
    });
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/cards/platform"
    );
    return NextResponse.json(
      { error: "platform-unavailable" },
      { status: 500 }
    );
  }
}
