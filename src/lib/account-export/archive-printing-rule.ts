/**
 * A printing rule as the account archive writes it: the player's own, or one deck's (I-57).
 *
 * Identity context, pure.
 *
 * @module account-export/archive-printing-rule
 */
import { z } from "zod";
import { exclusionsOf } from "@/lib/printing/printing-preference";
import type { PrintingPreferenceRow } from "@/lib/printing/printing-preference-row";
/**
 * A printing rule, the player's or one deck's own (I-57). Its words are those of
 * `lib/printing/printing-rule.ts`, as stored: a later version may know others.
 */
export const archivedPrintingRule = z.strictObject({
  order: z.string(),
  frame: z.string().nullable(),
  exclusions: z.array(z.string()),
  ownedFirst: z.boolean(),
  updatedAt: z.iso.datetime(),
});

/** @returns the rule, its exclusions as a list of names */
export function printingRuleOf(
  row: PrintingPreferenceRow
): z.infer<typeof archivedPrintingRule> {
  return {
    order: row.order,
    frame: row.frame,
    exclusions: [...exclusionsOf(row)],
    ownedFirst: row.ownedFirst,
    updatedAt: row.updatedAt.toISOString(),
  };
}
