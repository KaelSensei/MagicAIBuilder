/**
 * The printing rule route for a player who saved no rule (I-57 slice 5).
 *
 * Part of the shared test kit. Each card added to a deck by its name asks this
 * route, so a test that adds one and is not about the rule registers this
 * handler: the card then keeps the printing it has. The preview of a list that names a printing asks
 * whether a rule is saved, which `noSavedPrintingRule` answers.
 *
 * @module test/no-printing-rule
 */
import { http, HttpResponse, type HttpHandler } from "msw";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";

/** What the route answers a player who saved no rule. */
export const NO_RULE: RuledPrintingsAnswer = { hasRule: false, printings: [] };

/** Answers `POST /api/printings/resolve` as for a player without a rule. */
export const noPrintingRule: HttpHandler = http.post(
  "/api/printings/resolve",
  () => HttpResponse.json(NO_RULE)
);

/** Answers `GET /api/user/printing-preference` as for a player without a rule. */
export const noSavedPrintingRule: HttpHandler = http.get(
  "/api/user/printing-preference",
  () => HttpResponse.json({ isSaved: false })
);
