/**
 * The review of a build whose main build moved (I-55 slice 6). The answers are in
 * `review-handler.ts`.
 *
 * Deck building. The deck's owner only. The deck's own cards are never written here.
 *
 * @module api/decks/[id]/builds/[buildId]/review
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { reviewBuildRoute } from "./review-handler";

const review = reviewBuildRoute({
  store: deckBuildPorts.store,
  requireAuth,
  cardsBudget: (userId) => checkRateLimit("deck-build-cards", userId),
  now: () => new Date(),
});

/** POST /api/decks/[id]/builds/[buildId]/review */
export async function POST(
  request: Request,
  context: RouteParams<"id" | "buildId">
) {
  return review(request, context);
}
