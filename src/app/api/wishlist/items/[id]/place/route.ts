/**
 * `/api/wishlist/items/[id]/place`: where an item stands in the player's own order (I-56 slice 1).
 *
 * Collection context.
 *
 * @module api/wishlist/items/[id]/place
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { wantedList } from "@/lib/collection/wanted/wanted-list.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { wantedPlaceHandlers } from "@/app/api/wishlist/items/wanted-items-handlers";

const handlers = wantedPlaceHandlers({
  requireAuth,
  list: wantedList,
  spendEdit: (userId) => checkRateLimit("wanted-list-edit", userId),
});

/** PUT /api/wishlist/items/[id]/place: `{ "after": "<item id>" }`, or null for the first place. */
export async function PUT(request: Request, context: RouteParams<"id">) {
  return handlers.PUT(request, context);
}
