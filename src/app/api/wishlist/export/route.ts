/**
 * `/api/wishlist/export`: the signed-in player's whole wanted list, in the deck text format (I-56
 * slice 1).
 *
 * Collection context. Session only.
 *
 * @module api/wishlist/export
 */
import { requireAuth } from "@/lib/auth/helpers";
import { wantedList } from "@/lib/collection/wanted/wanted-list.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { wantedExportHandlers } from "@/app/api/wishlist/wanted-text-handlers";

const handlers = wantedExportHandlers({
  requireAuth,
  list: wantedList,
  spend: (userId) => checkRateLimit("wanted-list-export", userId),
});

/** GET /api/wishlist/export: `{ "text": "1 Sol Ring\n…" }`. */
export async function GET() {
  return handlers.GET();
}
