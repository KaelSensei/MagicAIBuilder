/**
 * Asks whether a printing rule chooses for the signed-in player, before a page offers it to them
 * (I-57 slices 8 and 10).
 *
 * Deck building, browser only.
 *
 * @module printing/has-saved-rule
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isRecord } from "@/lib/guards";

/** The copy a player asked for waits for this answer: past it, they go on as without a rule. */
const DEADLINE_MS = 5_000;

/** @returns false when the answer holds no rule, the player is signed out or none came in time */
async function answerHolds(
  url: string,
  hasRule: (body: Record<string, unknown>) => boolean
): Promise<boolean> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch(url, { signal });
      const body: unknown = response.ok ? await response.json() : null;
      return isRecord(body) && hasRule(body);
    }, DEADLINE_MS);
  } catch {
    return false;
  }
}

/** @returns true when the player saved a rule for all their decks */
export function hasSavedPrintingRule(): Promise<boolean> {
  return answerHolds(
    "/api/user/printing-preference",
    ({ isSaved }) => isSaved === true
  );
}

/** @returns true when one of the player's decks follows a rule: its own, or the player's */
export function deckFollowsPrintingRule(deckId: string): Promise<boolean> {
  return answerHolds(
    `/api/decks/${encodeURIComponent(deckId)}/printing-rule`,
    ({ deck, account }) => isRecord(deck) || isRecord(account)
  );
}
