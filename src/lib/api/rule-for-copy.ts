/**
 * Asks the player's pins and saved printing rule about the cards of a copy, for the fork and card
 * package routes (I-57 slices 8 and 11).
 *
 * Deck building, server only. A player who saved no rule is answered before the rate limit, so they
 * copy as often as before (D-46): their pins cost Scryfall one request at most for 75 cards.
 *
 * @module api/rule-for-copy
 */
import "server-only";
import type { NextResponse } from "next/server";
import type { CopiedPrintingsChoice } from "@/lib/deck/copied-printings";
import type { NewPrintingRow } from "@/lib/deck/printing-review";
import {
  pinnedCopyOf,
  ruledCopyOf,
  type CopiedRow,
  type RuledCopy,
} from "@/lib/deck/ruled-copy";
import {
  decideOwnPrintings,
  readOwnPrintings,
  type PrintingsTarget,
} from "@/lib/printing/printings-for-player";
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import { checkRateLimit } from "@/lib/rate-limit";
import { jsonError, rateLimitResponse } from "./route-kit";

/** What the pins and the rule came to. */
export interface CopyDecisions {
  /** By card name; null when the copy keeps the source's printings. */
  readonly decisions: ReadonlyMap<string, PrintingResolution> | null;
  /** False when neither the deck nor the player has a rule: `decisions` then holds pinned cards only. */
  readonly hasRule: boolean;
}

/** The same, or the answer to send in its place. */
export type RuleForCopy =
  | ({ readonly ok: true } & CopyDecisions)
  | { readonly ok: false; readonly response: NextResponse };

/**
 * @param target - the deck the copies go to, whose own rule goes first, and the signed-in player
 * @param choice - what they asked for
 * @param names - the cards' names, each once
 * @throws when the rule, the pins or the collection cannot be read
 */
export async function ruleForCopy(
  target: PrintingsTarget,
  choice: CopiedPrintingsChoice,
  names: readonly string[]
): Promise<RuleForCopy> {
  const keepsSource = { ok: true, decisions: null, hasRule: false } as const;
  if (choice === "source") return keepsSource;
  const { userId } = target;
  const own = await readOwnPrintings(target);
  if (own.rule === null) {
    const decisions = await decideOwnPrintings(userId, names, own);
    return decisions.size > 0
      ? { ok: true, decisions, hasRule: false }
      : keepsSource;
  }
  const budget = await checkRateLimit("deck-printings", userId);
  if (!budget.allowed) {
    return {
      ok: false,
      response: rateLimitResponse(budget, "Too many printings asked"),
    };
  }
  const decisions = await decideOwnPrintings(userId, names, own);
  return { ok: true, decisions, hasRule: true };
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
 * @param own - what the pins and the rule came to
 * @param rows - the rows to save, in the source's printings
 * @param held - the rows of the deck they join, none for a new deck
 */
export function copyUnderRule(
  { decisions, hasRule }: CopyDecisions,
  rows: readonly CopiedRow[],
  held: readonly NewPrintingRow[] = []
): CopyUnderRule {
  if (decisions === null) return { ok: true, ruled: null };
  const ruled = hasRule
    ? ruledCopyOf(rows, decisions, held)
    : pinnedCopyOf(rows, decisions, held);
  return ruled === null
    ? {
        ok: false,
        response: jsonError(424, "The printings could not be looked up"),
      }
    : { ok: true, ruled };
}
