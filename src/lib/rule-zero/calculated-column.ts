/**
 * The calculated column of a Rule 0 sheet (I-15 slice 2).
 *
 * The declared speed stays whatever the player typed. This column only
 * carries I-77's estimate, its method version and a link to the list that
 * shows how that estimate was reached. It has no writer: nothing here copies
 * a number onto the draft (requirement 1.3).
 *
 * A format without bracket scoring has no assessment, so it has no column:
 * the sheet then shows no estimate and no link to a list that is not on the
 * page.
 *
 * I-78's table line is not in this column. That initiative's first slice has
 * not shipped, and the dependency of this slice is I-77 slice 1.
 *
 * @module rule-zero/calculated-column
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";

/** I-77's estimate, with the method and rules versions that reached it. */
export interface BracketReading {
  readonly estimate: BracketLevel;
  readonly methodVersion: number;
  readonly rulesVersionId: string;
}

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
 * Build the calculated column from the deck's bracket assessment.
 *
 * @param assessment - `explainBracket`'s output, or null for a format without
 *   bracket scoring
 * @returns the column, labelled calculated, with the audit link; `undefined`
 *   without an assessment, so the sheet shows no column
 */
export function calculatedBracketColumn(
  assessment: BracketAssessment | null
): CalculatedBracketColumn | undefined {
  if (assessment === null) return undefined;
  return {
    label: "calculated",
    auditHref: "#bracket-estimate",
    reading: {
      estimate: assessment.estimate,
      methodVersion: assessment.methodVersion,
      rulesVersionId: assessment.rulesVersionId,
    },
  };
}
