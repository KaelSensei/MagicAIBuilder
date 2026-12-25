/**
 * `GET /api/precons/lines/[line]/comparison` — one precon line's decks side by
 * side (I-106 slice 2). Read-only and public, limited per client address
 * because a miss reads Scryfall and Commander Spellbook. The page asks it only
 * to try a failed row again: it is served with the comparison in its HTML.
 *
 * @module api/precons/lines/comparison
 */
import { NextResponse } from "next/server";
import { rateLimitResponse } from "@/lib/api/route-kit";
import { logger } from "@/lib/logger";
import { loadLineComparison } from "@/lib/precon/line-comparison-read";
import { lineComparisonResponse } from "@/lib/precon/line-comparison-response";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const READS_PER_CLIENT = 6;
const READ_WINDOW_MS = 60 * 1000;

interface RouteContext {
  readonly params: Promise<{ readonly line: string }>;
}

/** The comparison of the line whose set code the address names. */
export async function GET(
  request: Request,
  { params }: RouteContext
): Promise<NextResponse> {
  const budget = checkRateLimit(
    `precon-comparison:${getClientIp(request)}`,
    READS_PER_CLIENT,
    READ_WINDOW_MS
  );
  if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

  try {
    const { line } = await params;
    return await lineComparisonResponse(line, loadLineComparison);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/precons/lines/[line]/comparison"
    );
    return NextResponse.json(
      { error: "comparison-unavailable" },
      { status: 500 }
    );
  }
}
