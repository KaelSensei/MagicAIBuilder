/**
 * A printing rule as the account archive writes it: the player's own, or one deck's (I-57).
 *
 * Identity context, pure.
 *
 * @module account-export/archive-printing-rule
 */
import { exclusionsOf } from "@/lib/printing/printing-preference";
import type { PrintingPreferenceRow } from "@/lib/printing/printing-preference-row";
import type { AccountArchive } from "./archive-schema";

type ArchivedRule = NonNullable<AccountArchive["printingPreference"]>;

/** @returns the rule, its exclusions as a list of names */
export function printingRuleOf(row: PrintingPreferenceRow): ArchivedRule {
  return {
    order: row.order,
    frame: row.frame,
    exclusions: [...exclusionsOf(row)],
    ownedFirst: row.ownedFirst,
    updatedAt: row.updatedAt.toISOString(),
  };
}
