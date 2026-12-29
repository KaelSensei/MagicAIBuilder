/**
 * The decks a player keeps twice (I-55 slice 8, 2.4): the pairs of their own decks led alike whose
 * main decks are nearly the same. The page asks only when the player presses the button. The answer
 * is in `near-duplicates-handler.ts`.
 *
 * Deck building. Session only: the caller's own decks are read.
 *
 * @module api/decks/near-duplicates
 */
import { requireAuth } from "@/lib/auth/helpers";
import { prisma } from "@/lib/db/prisma";
import { prismaComparedDecks } from "@/lib/deck/builds/prisma-compared-decks";
import { checkRateLimit } from "@/lib/rate-limit";
import { findNearDuplicatesRoute } from "./near-duplicates-handler";

const find = findNearDuplicatesRoute({
  decks: prismaComparedDecks(prisma),
  requireAuth,
  budget: (userId) => checkRateLimit("deck-near-duplicates", userId),
});

/** GET /api/decks/near-duplicates */
export async function GET() {
  return find();
}
