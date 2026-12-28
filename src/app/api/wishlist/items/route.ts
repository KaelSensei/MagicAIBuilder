/**
 * `/api/wishlist/items`: the signed-in player's private wanted list (I-56 slice 1).
 *
 * Collection context. Session only: nobody else can read it, and no route shares it.
 *
 * @module api/wishlist/items
 */
import { requireAuth } from "@/lib/auth/helpers";
import { wantedList } from "@/lib/collection/wanted/wanted-list.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { wantedItemsHandlers } from "./wanted-items-handlers";

const handlers = wantedItemsHandlers({
  requireAuth,
  list: wantedList,
  spendRead: (userId) => checkRateLimit("wanted-list-cards", userId),
});

/** GET /api/wishlist/items?after=<next>: `WantedRows`, 50 at a time in the player's order. */
export async function GET(request: Request) {
  return handlers.GET(request);
}

/** POST /api/wishlist/items: `{ "scryfallId": "…", "finish": "foil" }`; what is left out is the default. */
export async function POST(request: Request) {
  return handlers.POST(request);
}
