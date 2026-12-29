/**
 * `/api/wishlist/paste`: a pasted list, weighed against the signed-in player's wanted list or added
 * to it (I-56 slice 1).
 *
 * Collection context. Session only. POST for both, because 200 cards do not fit in an address.
 *
 * @module api/wishlist/paste
 */
import { requireAuth } from "@/lib/auth/helpers";
import { wantedList } from "@/lib/collection/wanted/wanted-list.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { wantedPasteHandlers } from "@/app/api/wishlist/wanted-text-handlers";

/** Three collection requests to Scryfall, one after another, behind those of other players. */
export const maxDuration = 60;

const handlers = wantedPasteHandlers({
  requireAuth,
  list: wantedList,
  spend: (userId) => checkRateLimit("wanted-list-paste", userId),
});

/** POST /api/wishlist/paste: `{ "mode": "preview", "cards": [{ "scryfallId": "…", … }] }`. */
export async function POST(request: Request) {
  return handlers.POST(request);
}
