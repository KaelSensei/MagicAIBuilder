/**
 * The printings the player's saved rule, or the own rule of the deck named,
 * gives to cards added by their name alone (I-57 slices 5 and 10).
 *
 * Deck building. Signed-in players only, and counted per account: a card nobody
 * asked for that day costs Scryfall searches. It saves nothing: the browser
 * writes the row. A card the rule could not decide is left out of a 200, so a
 * Scryfall failure never blocks an addition. POST because a decklist's names do
 * not fit in an address. A deck that is not the player's answers as a missing one.
 *
 * @module api/printings/resolve
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { isDeckOf } from "@/lib/printing/deck-printing-rule-store";
import { printingsForPlayer } from "@/lib/printing/printings-for-player";
import { MAX_RULED_NAMES } from "@/lib/printing/ruled-printing";
import { checkRateLimit } from "@/lib/rate-limit";

/** Eight searches and four collection reads, 500 ms apart, when Scryfall is slow to answer each. */
export const maxDuration = 60;

/** Far above any English card name: it only bounds the body. */
const MAX_NAME_LENGTH = 200;

const askSchema = z.strictObject({
  /** The deck the cards go to. Without one, as from a page loaded before slice 10, the player's rule. */
  deckId: z.string().min(1).max(50).optional(),
  names: z
    .array(z.string().trim().min(1).max(MAX_NAME_LENGTH))
    .min(1)
    .max(MAX_RULED_NAMES),
});

/** POST /api/printings/resolve — the printing of each card named in the body, under the rule of the deck they go to. */
export async function POST(request: Request) {
  const result = await requireAuth();
  if (result.error) return result.error;

  const { id } = result.session.user;
  const budget = await checkRateLimit("printing-resolve", id);
  if (!budget.allowed) {
    return rateLimitResponse(budget, "Too many printings asked");
  }

  const jsonBody = await readJsonBody(request);
  if (!jsonBody.ok) return jsonBody.response;
  const parsed = askSchema.safeParse(jsonBody.value);
  if (!parsed.success) return jsonError(400, "Invalid card names");

  const { deckId = null, names } = parsed.data;
  try {
    if (deckId !== null && !(await isDeckOf({ userId: id, deckId }))) {
      return jsonError(404, "Deck not found");
    }
    return NextResponse.json(
      await printingsForPlayer({ userId: id, deckId }, names)
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/printings/resolve");
    return jsonError(500, "Failed to resolve the printings");
  }
}
