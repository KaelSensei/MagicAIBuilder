/**
 * Asks whether the signed-in player saved a printing rule, before a page offers it to them (I-57
 * slice 8).
 *
 * Deck building, browser only.
 *
 * @module printing/has-saved-rule
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { isRecord } from "@/lib/guards";

/** The copy a player asked for waits for this answer: past it, they go on as without a rule. */
const DEADLINE_MS = 5_000;

/** @returns true when they saved one; false when not, signed out, or without an answer in time */
export async function hasSavedPrintingRule(): Promise<boolean> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch("/api/user/printing-preference", { signal });
      const body: unknown = response.ok ? await response.json() : null;
      return isRecord(body) && body.isSaved === true;
    }, DEADLINE_MS);
  } catch {
    return false;
  }
}
