/**
 * A deck's builds (I-55 slice 2): GET lists them, POST creates one from the main build, a snapshot,
 * another deck of the player (slice 8) or a pasted list. The answers are in `builds-handler.ts`.
 *
 * Deck building. The deck's owner only.
 *
 * @module api/decks/[id]/builds
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { createBuild, listBuilds } from "./builds-handler";

/** A pasted list is up to seven collection reads by printing, as many by name, then name searches. */
export const maxDuration = 60;

const ports = {
  ...deckBuildPorts,
  requireAuth,
  writeBudget: (userId: string) => checkRateLimit("deck-build", userId),
  listBudget: (userId: string) => checkRateLimit("deck-build-list", userId),
};
const list = listBuilds(ports);
const create = createBuild(ports);

/** GET /api/decks/[id]/builds */
export async function GET(request: Request, context: RouteParams<"id">) {
  return list(request, context);
}

/** POST /api/decks/[id]/builds */
export async function POST(request: Request, context: RouteParams<"id">) {
  return create(request, context);
}
