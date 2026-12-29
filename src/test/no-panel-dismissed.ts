/**
 * The help panels route for a player who dismissed none (I-64 slice 8).
 *
 * Part of the shared test kit. A page with a "What's this" panel asks this
 * route for a signed-in player, so a test of the page that is not about the
 * panel registers this handler.
 *
 * @module test/no-panel-dismissed
 */
import { http, HttpResponse, type HttpHandler } from "msw";
import type { DismissedPanelsAnswer } from "@/lib/help/help-panel-requests";

const NONE: DismissedPanelsAnswer = { dismissed: [] };

/** Answers `GET /api/user/help-panels` as for a player who dismissed no panel. */
export const noPanelDismissed: HttpHandler = http.get(
  "/api/user/help-panels",
  () => HttpResponse.json(NONE)
);
