/**
 * Shape check of an AI deck reply, before any card data is read (I-02).
 *
 * Each issue is a coded rule (`rejection-rule-code`); `validateGeneratedDeck`
 * words them as the English sentences of the server log (`rejection-rule`).
 *
 * @module ai/generated-deck-validation
 */
import type { AIDeckResponse } from "@/app/api/ai/build/types";
import { describeRejectionRule } from "./rejection-rule";
import { cutCardName } from "./rejection-rule-card-name";
import type { RejectionRule } from "./rejection-rule-code";

/**
 * Validate the shape of an AI deck reply before it is checked against card data.
 *
 * Only what needs no card data is checked here: the response shape, a
 * non-empty commander, named cards and positive integer quantities. Copy
 * limits, colour identity, legality and the deck size need card data and are
 * checked, and repaired where possible, by `checkGeneratedDeckLegality`.
 *
 * @param value - Untrusted provider output
 * @returns A list of validation issues, empty when the reply has a usable shape
 */
export function validateGeneratedDeck(value: unknown): readonly string[] {
  return validateGeneratedDeckCoded(value).map((rule) =>
    describeRejectionRule(rule)
  );
}

/**
 * The shape check of `validateGeneratedDeck`, each issue as a coded rule
 * rather than its English sentence, so the build stream can carry it.
 *
 * @param value - Untrusted provider output
 * @returns The rules the reply breaks, in list order; empty when its shape is usable
 */
export function validateGeneratedDeckCoded(
  value: unknown
): readonly RejectionRule[] {
  if (!isAIDeckResponse(value)) {
    return [{ code: "invalid_structure", params: {} }];
  }

  const issues: RejectionRule[] = [];

  if (value.commander.trim().length === 0) {
    issues.push({ code: "no_commander", params: {} });
  }

  for (const card of value.cards) {
    const name = card.name.trim();

    if (name.length === 0) {
      issues.push({ code: "card_without_name", params: {} });
    } else if (!Number.isInteger(card.quantity) || card.quantity < 1) {
      // The model wrote the name, at any length: cut once here, so the stream and the log agree.
      issues.push({
        code: "invalid_quantity",
        params: { card: cutCardName(name) },
      });
    }
  }

  return issues;
}

/**
 * Narrows untrusted provider output to the decklist shape.
 *
 * @param value - parsed provider output
 * @returns true when the value has a commander, a partner field and typed cards
 */
export function isAIDeckResponse(value: unknown): value is AIDeckResponse {
  if (typeof value !== "object" || value === null) return false;
  if (!("commander" in value) || typeof value.commander !== "string")
    return false;
  if (
    !("partner" in value) ||
    (value.partner !== null && typeof value.partner !== "string")
  ) {
    return false;
  }
  if (!("cards" in value) || !Array.isArray(value.cards)) return false;

  return value.cards.every(
    (card) =>
      typeof card === "object" &&
      card !== null &&
      "name" in card &&
      typeof card.name === "string" &&
      "quantity" in card &&
      typeof card.quantity === "number" &&
      "category" in card &&
      typeof card.category === "string"
  );
}
