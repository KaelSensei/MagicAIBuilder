/**
 * What the player's printing rule would change in a deck (I-57 slice 9, requirement 4.1).
 *
 * Deck building. The deck's owner only. It writes nothing and takes no body: the rule is the one
 * saved. POST because it may cost Scryfall searches, so no link or prefetch may run it.
 *
 * @module api/decks/[id]/printings/preview
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import { requireDeckOwner } from "@/lib/auth/helpers";
import { reviewDeckPrintings } from "@/lib/deck/change-set/printing-rule.server";
import { checkRateLimit } from "@/lib/rate-limit";

/** Up to three rounds of eight searches, 500 ms apart, and the collection reads around them. */
export const maxDuration = 60;

/** POST /api/decks/[id]/printings/preview — `PrintingReviewAnswer`. */
export async function POST(
  _request: Request,
  { params }: RouteParams<"id">
): Promise<NextResponse> {
  const { id: deckId } = await params;
  try {
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;

    const budget = await checkRateLimit("deck-printings", ownership.userId);
    if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

    const review = await reviewDeckPrintings(ownership.userId, deckId);
    return review === null
      ? jsonError(404, "Deck not found")
      : NextResponse.json(review);
  } catch (error) {
    logRouteFailure(error, "POST /api/decks/:id/printings/preview");
    return jsonError(500, "Failed to review the printings");
  }
}
