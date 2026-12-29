/**
 * The cards of every build of a deck, from which the list of builds gives each its bracket estimate
 * and its legality (I-55 3.1). The answer is in `../builds/builds-handler.ts`.
 *
 * Deck building. The deck's owner only.
 *
 * @module api/decks/[id]/build-cards
 */
import { listBuildCards } from "@/app/api/decks/[id]/builds/builds-handler";
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";

const list = listBuildCards({ store: deckBuildPorts.store, requireAuth });

/** GET /api/decks/[id]/build-cards */
export async function GET(request: Request, context: RouteParams<"id">) {
  return list(request, context);
}
