import { NextResponse } from "next/server";
import { readViewerId } from "@/lib/auth/session-registry/current-session";
import { logger } from "@/lib/logger";
import { findDeckForViewer } from "@/lib/deck/deck-for-viewer";
import { buildAskedFor, viewerDeckOnBuild } from "@/lib/deck/deck-on-build";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { rateLimitResponse, type RouteParams } from "@/lib/api/route-kit";

/** A 429 once this client has spent its read budget, otherwise null. */
async function readRateLimitResponse(
  request: Request
): Promise<NextResponse | null> {
  const limit = await checkRateLimit("deck-read", getClientIp(request));
  if (limit.allowed) return null;
  return rateLimitResponse(limit, "Too many deck requests");
}

/**
 * GET /api/deck/[id] — public deck view, no auth required for a public deck.
 *
 * The owner gets their whole deck, public or private. Anyone else gets a
 * public deck read through the public allowlist, and a private deck 404s.
 * See {@link findDeckForViewer}.
 *
 * `builds` lists the builds the owner shows, when there is one, and `?build=<slug>` answers the deck
 * on one of them (I-55 9.2). A build that is not shown 404s like one that does not exist, for the
 * owner too: their own builds are at `/api/decks/[id]/builds`.
 *
 * Anyone may call it without a key, so each client address gets
 * `PUBLIC_DECK_READS_PER_CLIENT` reads per minute, counted before the id
 * is checked or the deck is read. Each server
 * instance counts alone (`src/lib/rate-limit/limits.ts`).
 */
export async function GET(request: Request, { params }: RouteParams<"id">) {
  const rateLimited = await readRateLimitResponse(request);
  if (rateLimited) return rateLimited;

  const { id } = await params;

  if (!id || id.length > 50) {
    return NextResponse.json({ error: "Invalid deck id" }, { status: 400 });
  }

  try {
    const viewerId = await readViewerId();
    const found = await findDeckForViewer(id, viewerId);
    if (!found) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }
    const asked = new URL(request.url).searchParams.get("build");
    const { deck, isBuildMissing } = await viewerDeckOnBuild(
      found,
      viewerId,
      buildAskedFor(asked)
    );
    return isBuildMissing
      ? NextResponse.json({ error: "Build not found" }, { status: 404 })
      : NextResponse.json(deck);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/deck/:id",
      { id: String(id).slice(0, 50) }
    );
    return NextResponse.json(
      { error: "Failed to fetch deck" },
      { status: 500 }
    );
  }
}
