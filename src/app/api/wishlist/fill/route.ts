/**
 * `/api/wishlist/fill`: the signed-in player's wanted list, filled from what their decks miss (I-56
 * slice 2).
 *
 * Collection context. Session only. POST for the preview too, because its decks may not fit in an
 * address.
 *
 * @module api/wishlist/fill
 */
import { requireAuth } from "@/lib/auth/helpers";
import { wantedFill } from "@/lib/collection/wanted/fill/wanted-fill.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { wantedFillHandlers } from "./wanted-fill-handlers";

/** As for a paste: collection requests to Scryfall, one after another, behind other players'. */
export const maxDuration = 60;

const handlers = wantedFillHandlers({
  requireAuth,
  fill: wantedFill,
  spendRead: (userId) => checkRateLimit("wanted-list-cards", userId),
  spendFill: (userId) => checkRateLimit("wanted-list-fill", userId),
});

/** GET /api/wishlist/fill: `{ "decks": [{ "id": "…", "name": "…" }] }`. */
export async function GET() {
  return handlers.GET();
}

/** POST /api/wishlist/fill: `{ "mode": "preview", "deckIds": null }`, null for every deck. */
export async function POST(request: Request) {
  return handlers.POST(request);
}
