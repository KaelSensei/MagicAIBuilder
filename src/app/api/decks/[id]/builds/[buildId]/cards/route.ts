/**
 * Editing the cards of a build (I-55 slice 3). The answers are in `build-cards-handler.ts`.
 *
 * Deck building. The deck's owner only. The deck's own cards are never written here.
 *
 * @module api/decks/[id]/builds/[buildId]/cards
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { editBuildCardsRoute } from "./build-cards-handler";

const edit = editBuildCardsRoute({
  store: deckBuildPorts.store,
  requireAuth,
  cardsBudget: (userId) => checkRateLimit("deck-build-cards", userId),
});

/** PATCH /api/decks/[id]/builds/[buildId]/cards */
export async function PATCH(
  request: Request,
  context: RouteParams<"id" | "buildId">
) {
  return edit(request, context);
}
