/**
 * `/api/wishlist/settings`: the signed-in player's gift link, and whether its page gives prices (I-56
 * slice 3).
 *
 * Collection context. Session only. The page the link opens reads its data itself: no route serves it.
 *
 * @module api/wishlist/settings
 */
import { requireAuth } from "@/lib/auth/helpers";
import { giftLink } from "@/lib/collection/wanted/gifts/gifts.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { giftSettingsHandlers } from "./gift-settings-handlers";

const handlers = giftSettingsHandlers({
  requireAuth,
  giftLink,
  spend: (userId) => checkRateLimit("gift-link", userId),
});

/** GET /api/wishlist/settings: `GiftSettingsView`. */
export async function GET(request: Request) {
  return handlers.GET(request);
}

/**
 * PUT /api/wishlist/settings: `{ "action": "open" }`, `replace` with the token it replaces, `close`,
 * `showPrices`, or `clearReservations`, which answers alike whether there were any or not.
 */
export async function PUT(request: Request) {
  return handlers.PUT(request);
}
