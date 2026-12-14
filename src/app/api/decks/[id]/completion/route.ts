/**
 * `GET /api/decks/[id]/completion`: owned cards proposed for the jobs a Commander deck lacks, each
 * with its reason (I-76 slice 5).
 *
 * Deck building. The deck's owner only; it writes nothing about the deck. Six a minute per player,
 * because a first read of a collection can cost ten Scryfall requests.
 *
 * @module api/decks/[id]/completion
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  retryAfterHeaders,
  type RouteParams,
} from "@/lib/api/route-kit";
import { requireDeckOwner } from "@/lib/auth/helpers";
import {
  readCompletion,
  type CompletionRead,
} from "@/lib/deck/completion-read";
import { checkRateLimit } from "@/lib/rate-limit";

const PROPOSALS_PER_PLAYER = 6;
const WINDOW_MS = 60_000;

/** GET /api/decks/[id]/completion — the proposal, 422 when the deck cannot have one, 503 when Scryfall asks to wait. */
export async function GET(
  _request: Request,
  { params }: RouteParams<"id">
): Promise<NextResponse> {
  const { id: deckId } = await params;
  try {
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;

    const budget = checkRateLimit(
      `deck-completion:${ownership.userId}`,
      PROPOSALS_PER_PLAYER,
      WINDOW_MS
    );
    if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

    return responseOf(await readCompletion(ownership.userId, deckId));
  } catch (error) {
    logRouteFailure(error, "GET /api/decks/:id/completion");
    return jsonError(500, "Failed to propose cards");
  }
}

function responseOf(read: CompletionRead): NextResponse {
  switch (read.kind) {
    case "proposed":
      return NextResponse.json(read.answer, {
        headers: { "Cache-Control": "private, no-store" },
      });
    case "notFound":
      return jsonError(404, "Deck not found");
    case "notCommander":
      return jsonError(422, "Only a deck in the Commander format is completed");
    case "noCommander":
      return jsonError(422, "Choose a commander first");
    case "blocked":
      return NextResponse.json(
        { error: "Scryfall asked to wait" },
        { status: 503, headers: retryAfterHeaders(read) }
      );
    default: {
      const unknown: never = read;
      return unknown;
    }
  }
}
