/**
 * `GET /api/cards/platform?id=` — platform facts for up to 250 printings
 * (I-50 slice 1). Read-only. Set codes are reused for 24 hours.
 *
 * @module api/cards/platform
 */
import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { platformResponse } from "@/lib/scryfall/platform-response";
import { loadPlatformCard } from "@/lib/scryfall/platform-card-reader";
import { lookUpPlatformSet } from "@/lib/scryfall/platform-set-reader";

/** Platform facts for the requested printings. */
export async function GET(request: Request): Promise<NextResponse> {
  try {
    return await platformResponse(
      new URL(request.url),
      loadPlatformCard,
      lookUpPlatformSet
    );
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
