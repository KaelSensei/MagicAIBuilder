/**
 * `/api/user/help-panels`: the "What's this" panels the signed-in player
 * dismissed (I-64 requirement 5.3).
 *
 * Site context. Session only. `GET` writes nothing; `PUT` takes one order at a
 * time, and the same order twice changes nothing.
 *
 * @module api/user/help-panels
 */
import { requireAuth } from "@/lib/auth/helpers";
import { panelDismissalStore } from "@/lib/help/prisma-panel-dismissal-store";
import { helpPanelsHandlers } from "./help-panels-handlers";

const handlers = helpPanelsHandlers({
  requireAuth,
  store: panelDismissalStore,
});

/** GET /api/user/help-panels: `{ "dismissed": ["collection"] }`. */
export async function GET() {
  return handlers.GET();
}

/** PUT /api/user/help-panels: `{ "dismiss": "collection" }`, or `{ "showAgain": true }`. */
export async function PUT(request: Request) {
  return handlers.PUT(request);
}
