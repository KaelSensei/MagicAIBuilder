/**
 * `GET /api/cards/platform?id=` — platform facts for up to 250 printings
 * (I-50 slice 1), and for the tokens, game helpers and meld results they
 * bring to the table (4.4, 4.6). Read-only and public, limited to six
 * requests a minute per client address. Printings are read through the
 * shared card cache; set codes come from one sets list, reused for 24 hours.
 *
 * @module api/cards/platform
 */
import { NextResponse } from "next/server";
import { rateLimitResponse } from "@/lib/api/route-kit";
import { logger } from "@/lib/logger";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  PLATFORM_READ_WINDOW_MS,
  PLATFORM_READS_PER_CLIENT,
  platformResponse,
} from "@/lib/scryfall/platform-response";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { platformSetsFromScryfall } from "@/lib/scryfall/platform-set-reader";

/** Platform facts for the requested printings. */
export async function GET(request: Request): Promise<NextResponse> {
  const budget = checkRateLimit(
    `cards-platform:${getClientIp(request)}`,
    PLATFORM_READS_PER_CLIENT,
    PLATFORM_READ_WINDOW_MS
  );
  if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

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
