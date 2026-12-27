/**
 * What the browser asks of a deck's printing rule: to read it beside the player's own, to save one,
 * and to go back to the player's (I-57 slice 10).
 *
 * Deck building, browser only, loaded on demand. The routes' own `error` texts are English and never
 * shown.
 *
 * @module printing/deck-printing-rule-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isRecord } from "@/lib/guards";
import { printingRuleWasSaved } from "./ask-printing-rule";
import type { DeckPrintingRules } from "./deck-printing-rule";
import type { PrintingPreferenceFields } from "./printing-preference";

const ruleUrl = (deckId: string) =>
  `/api/decks/${encodeURIComponent(deckId)}/printing-rule`;

const isRuleOrNone = (value: unknown) =>
  value === null || (isRecord(value) && typeof value.order === "string");

/** The route and the page are deployed together: the shape is checked, not each field. */
const isRules = (body: unknown): body is DeckPrintingRules =>
  isRecord(body) && isRuleOrNone(body.deck) && isRuleOrNone(body.account);

/** @throws when the server gives no answer, or refuses */
export function fetchDeckPrintingRules(
  deckId: string
): Promise<DeckPrintingRules> {
  return withRequestDeadline(async (signal) => {
    const response = await fetch(ruleUrl(deckId), { signal });
    const body: unknown = response.ok ? await response.json() : null;
    if (!isRules(body)) throw new Error("No printing rule read for the deck");
    return body;
  });
}

const UNAUTHORIZED = 401;

/**
 * Gives a deck a rule of its own, or takes it away. Never throws: no answer in time is `failed`.
 *
 * @param rule - the rule, or null for the deck to follow its owner's
 */
export async function saveDeckPrintingRule(
  deckId: string,
  rule: PrintingPreferenceFields | null
): Promise<"saved" | "signedOut" | "failed"> {
  try {
    const { ok, status } = await withRequestDeadline((signal) =>
      fetch(ruleUrl(deckId), {
        ...(rule
          ? {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(rule),
            }
          : { method: "DELETE" }),
        signal,
      })
    );
    if (ok) {
      // The next card added must ask, even if this deck followed no rule until now.
      printingRuleWasSaved();
      return "saved";
    }
    return status === UNAUTHORIZED ? "signedOut" : "failed";
  } catch {
    return "failed";
  }
}
