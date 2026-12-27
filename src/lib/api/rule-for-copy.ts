/**
 * Asks the player's saved printing rule about the cards of a copy, for the fork and card package
 * routes (I-57 slice 8).
 *
 * Deck building, server only. A player who saved no rule is answered before the rate limit, so they
 * copy as often as before (D-46).
 *
 * @module api/rule-for-copy
 */
import "server-only";
import type { NextResponse } from "next/server";
import type { CopiedPrintingsChoice } from "@/lib/deck/copied-printings";
import type { NewPrintingRow } from "@/lib/deck/printing-review";
import {
  ruledCopyOf,
  type CopiedRow,
  type RuledCopy,
} from "@/lib/deck/ruled-copy";
import { readPrintingRule } from "@/lib/printing/printing-preference-store";
import { printingDecisions } from "@/lib/printing/printings-for-player";
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import { checkRateLimit } from "@/lib/rate-limit";
import { jsonError, rateLimitResponse } from "./route-kit";

/** What the rule came to, or the answer to send in its place. */
export type RuleForCopy =
  | {
      readonly ok: true;
      /** By card name; null when the copy keeps the source's printings. */
      readonly decisions: ReadonlyMap<string, PrintingResolution> | null;
    }
  | { readonly ok: false; readonly response: NextResponse };

/**
 * @param userId - the signed-in player
 * @param choice - what they asked for
 * @param names - the cards' names, each once
 * @throws when the rule or the collection cannot be read
 */
export async function ruleForCopy(
  userId: string,
  choice: CopiedPrintingsChoice,
  names: readonly string[]
): Promise<RuleForCopy> {
  if (choice === "source" || (await readPrintingRule(userId)) === null) {
    return { ok: true, decisions: null };
  }
  const budget = await checkRateLimit("deck-printings", userId);
  if (!budget.allowed) {
    return {
      ok: false,
      response: rateLimitResponse(budget, "Too many printings asked"),
    };
  }
  return { ok: true, decisions: await printingDecisions(userId, names) };
}

/** The copy under the rule, or the 424 of one whose printings Scryfall did not give. */
export type CopyUnderRule =
  | {
      readonly ok: true;
      /** Null when the copy keeps the source's printings. */
      readonly ruled: RuledCopy | null;
    }
  | { readonly ok: false; readonly response: NextResponse };

/**
 * Gives the rows of a copy the printings {@link ruleForCopy} found, all of them or none.
 *
 * @param decisions - what the rule came to; null keeps the source's printings
 * @param rows - the rows to save, in the source's printings
 * @param held - the rows of the deck they join, none for a new deck
 */
export function copyUnderRule(
  decisions: ReadonlyMap<string, PrintingResolution> | null,
  rows: readonly CopiedRow[],
  held?: readonly NewPrintingRow[]
): CopyUnderRule {
  if (decisions === null) return { ok: true, ruled: null };
  const ruled = ruledCopyOf(rows, decisions, held);
  return ruled === null
    ? {
        ok: false,
        response: jsonError(424, "The printings could not be looked up"),
      }
    : { ok: true, ruled };
}
