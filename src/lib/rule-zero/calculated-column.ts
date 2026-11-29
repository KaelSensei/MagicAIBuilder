/**
 * The calculated column of a Rule 0 sheet (I-15 slice 2).
 *
 * The declared speed stays whatever the player typed. This column only
 * carries I-77's estimate, its method version and a link to the list that
 * shows how that estimate was reached. It has no writer: nothing here copies
 * a number onto the draft (requirement 1.3).
 *
 * I-78's table line is not in this column. That initiative's first slice has
 * not shipped, and the dependency of this slice is I-77 slice 1.
 *
 * @module rule-zero/calculated-column
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { RuleZeroSheetDraft } from "./sheet";

/** I-77's estimate, or the explicit absence of one. */
export type BracketReading =
  | {
      readonly kind: "estimated";
      readonly estimate: BracketLevel;
      readonly methodVersion: number;
      readonly rulesVersionId: string;
    }
  | { readonly kind: "notChecked" };

/**
 * The calculated column. `label` is the fixed word "calculated", so a caller
 * cannot present the estimate as something the player declared.
 */
export interface CalculatedBracketColumn {
  readonly label: "calculated";
  /** The in-page list that shows how the estimate was reached. */
  readonly auditHref: "#bracket-estimate";
  readonly reading: BracketReading;
}

/**
 * Build the calculated column from a bracket reading.
 *
 * @param reading - an estimate with its method, or `notChecked` when the deck has none
 * @returns the column, labelled calculated, with the audit link
 */
export function calculatedBracketColumn(reading: BracketReading): CalculatedBracketColumn {
  return { label: "calculated", auditHref: "#bracket-estimate", reading };
}

/**
 * The draft that sits beside the column.
 *
 * The column is an argument so a caller cannot forget it, and the return is
 * the draft unchanged: the estimate is not a declared field.
 *
 * @param draft - the fields the player declared
 * @param _column - the calculated column shown beside those fields
 * @returns the same draft
 */
export function declaredDraftBesideColumn(
  draft: RuleZeroSheetDraft,
  _column: CalculatedBracketColumn
): RuleZeroSheetDraft {
  return draft;
}
