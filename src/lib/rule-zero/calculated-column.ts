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
 * page. An estimate made while the combo floor could not be checked carries
 * the reason, so the column never shows it as final (I-77 4.3).
 *
 * I-78's table line is not in this column. That initiative's first slice has
 * not shipped, and the dependency of this slice is I-77 slice 1.
 *
 * @module rule-zero/calculated-column
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type {
  BracketAssessment,
  BracketFloorRow,
} from "@/lib/deck/bracket-assessment";

/** A floor row the method could not check. */
type UncheckedFloorRow = Extract<BracketFloorRow, { status: "notChecked" }>;

/**
 * Why an estimate is not complete: the combo lookup has not answered yet, or
 * it failed, so the two-card-combo floor was not checked (I-77 4.3).
 */
export type IncompleteReason = UncheckedFloorRow["reason"];

/** I-77's estimate, with the method and rules versions that reached it. */
interface BracketEstimateFields {
  readonly estimate: BracketLevel;
  readonly methodVersion: number;
  readonly rulesVersionId: string;
}

/**
 * The estimate the column shows. `complete` is the assessment's own flag;
 * an incomplete reading names its reason, so it is worded as an estimate
 * without combo data and never as a final bracket (I-77 4.3).
 */
export type BracketReading =
  | (BracketEstimateFields & { readonly complete: true })
  | (BracketEstimateFields & {
      readonly complete: false;
      readonly reason: IncompleteReason;
    });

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
    reading: readingOf(assessment),
  };
}

/** The assessment's estimate, marked incomplete with its reason when it is. */
function readingOf(assessment: BracketAssessment): BracketReading {
  const fields: BracketEstimateFields = {
    estimate: assessment.estimate,
    methodVersion: assessment.methodVersion,
    rulesVersionId: assessment.rulesVersionId,
  };
  if (assessment.complete) return { ...fields, complete: true };
  return { ...fields, complete: false, reason: incompleteReason(assessment) };
}

/**
 * The reason the unchecked floor row gives. Should an incomplete assessment
 * name none, it reads as made without combo data, the wording I-77 4.3 gives
 * every incomplete estimate.
 */
function incompleteReason(assessment: BracketAssessment): IncompleteReason {
  const unchecked = assessment.floors.find(
    (row): row is UncheckedFloorRow => row.status === "notChecked"
  );
  return unchecked?.reason ?? "comboDataUnavailable";
}
