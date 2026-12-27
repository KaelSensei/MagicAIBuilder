/**
 * The printing rule route for a player who saved no rule (I-57 slice 5).
 *
 * Part of the shared test kit. Each card added to a deck by its name asks this
 * route, so a test that adds one and is not about the rule registers this
 * handler: the card then keeps the printing it has. The preview of a list that names a printing asks
 * whether the open deck follows a rule, as the Deck Price panel does: `noDeckPrintingRule` answers both.
 *
 * @module test/no-printing-rule
 */
import { http, HttpResponse, type HttpHandler } from "msw";
import type { DeckPrintingRules } from "@/lib/printing/deck-printing-rule";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";

/** What the route answers a player who saved no rule. */
export const NO_RULE: RuledPrintingsAnswer = { hasRule: false, printings: [] };

/** Answers `POST /api/printings/resolve` as for a player without a rule. */
export const noPrintingRule: HttpHandler = http.post(
  "/api/printings/resolve",
  () => HttpResponse.json(NO_RULE)
);

/** What `GET /api/decks/[id]/printing-rule` answers when neither the deck nor its player has one. */
export const NO_DECK_RULE: DeckPrintingRules = { deck: null, account: null };

/** Answers `GET /api/decks/[id]/printing-rule` as for a deck that follows no rule. */
export const noDeckPrintingRule: HttpHandler = http.get(
  "/api/decks/:id/printing-rule",
  () => HttpResponse.json(NO_DECK_RULE)
);
