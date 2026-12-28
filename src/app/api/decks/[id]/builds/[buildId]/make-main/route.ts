/**
 * Making a build the main one (I-55 slice 7). The answers are in
 * `../move-main-handlers.ts`.
 *
 * Deck building. The deck's owner only. It writes the deck's own cards.
 *
 * @module api/decks/[id]/builds/[buildId]/make-main
 */
import { makeMainRoute } from "@/app/api/decks/[id]/builds/[buildId]/move-main-handlers";
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";
import { checkRateLimit } from "@/lib/rate-limit";

const makeMain = makeMainRoute({
  store: deckBuildPorts.store,
  requireAuth,
  writeBudget: (userId) => checkRateLimit("deck-build", userId),
  now: () => new Date(),
});

/** POST /api/decks/[id]/builds/[buildId]/make-main */
export async function POST(
  request: Request,
  context: RouteParams<"id" | "buildId">
) {
  return makeMain(request, context);
}
