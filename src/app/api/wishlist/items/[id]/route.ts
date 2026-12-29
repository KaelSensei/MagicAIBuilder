/**
 * `/api/wishlist/items/[id]`: one item of the signed-in player's wanted list (I-56 slice 1).
 *
 * Collection context. Another player's item answers as one that does not exist.
 *
 * @module api/wishlist/items/[id]
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { wantedList } from "@/lib/collection/wanted/wanted-list.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { wantedItemHandlers } from "@/app/api/wishlist/items/wanted-items-handlers";

const handlers = wantedItemHandlers({
  requireAuth,
  list: wantedList,
  spendRead: (userId) => checkRateLimit("wanted-list-cards", userId),
  spendEdit: (userId) => checkRateLimit("wanted-list-edit", userId),
});

/** PATCH /api/wishlist/items/[id]: `{ "quantity": 2 }`, only what changed. */
export async function PATCH(request: Request, context: RouteParams<"id">) {
  return handlers.PATCH(request, context);
}

/** DELETE /api/wishlist/items/[id]: 204, the second time too. */
export async function DELETE(request: Request, context: RouteParams<"id">) {
  return handlers.DELETE(request, context);
}
