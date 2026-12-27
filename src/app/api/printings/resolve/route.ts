/**
 * The printings the player's saved rule gives to cards added by their name
 * alone (I-57 slice 5).
 *
 * Deck building. Signed-in players only, and counted per account: a card nobody
 * asked for that day costs Scryfall searches. It saves nothing: the browser
 * writes the row. A card the rule could not decide is left out of a 200, so a
 * Scryfall failure never blocks an addition. POST because a decklist's names do
 * not fit in an address.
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
import { printingsForPlayer } from "@/lib/printing/printings-for-player";
import { MAX_RULED_NAMES } from "@/lib/printing/ruled-printing";
import { checkRateLimit } from "@/lib/rate-limit";

/** Eight searches and four collection reads, 500 ms apart, when Scryfall is slow to answer each. */
export const maxDuration = 60;

/** Far above any English card name: it only bounds the body. */
const MAX_NAME_LENGTH = 200;

const namesSchema = z.strictObject({
  names: z
    .array(z.string().trim().min(1).max(MAX_NAME_LENGTH))
    .min(1)
    .max(MAX_RULED_NAMES),
});

/** POST /api/printings/resolve — the printing of each card named in the body, under the player's rule. */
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
  const parsed = namesSchema.safeParse(jsonBody.value);
  if (!parsed.success) return jsonError(400, "Invalid card names");

  try {
    return NextResponse.json(await printingsForPlayer(id, parsed.data.names));
  } catch (error) {
    logRouteFailure(error, "POST /api/printings/resolve");
    return jsonError(500, "Failed to resolve the printings");
  }
}
