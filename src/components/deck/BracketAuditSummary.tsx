"use client";
/**
 * The top of the bracket audit: the "estimated" and "beta" labels, the result
 * line that names the block that decided, what the missing combo data leaves
 * out, the owner's own bracket and the Bracket 5 line (I-77 requirements 1.2
 * to 1.6, 2.3, 2.6 and 4.3).
 *
 * Deck building (ui). It words the assessment and computes nothing. The
 * estimate is never called the player's own bracket; a bracket the owner set
 * stays beside it, apart.
 *
 * @module deck/BracketAuditSummary
 */
import { useTranslations } from "next-intl";
import type { BracketLevel } from "@/lib/constants/brackets";
import type {
  BracketAssessment,
  ComboSource,
} from "@/lib/deck/bracket-assessment";

/**
 * What the estimate line says when the combo lookup has not answered, failed,
 * or never ran on a list too short for it; the combo row says which (I-77 4.3).
 */
const WITHOUT_COMBOS_KEY = {
  pending: "withoutCombosYet",
  unavailable: "withoutCombos",
  notLookedUp: "withoutCombos",
} as const satisfies Readonly<
  Record<Exclude<ComboSource["kind"], "commanderSpellbook">, string>
>;

const CHIP_CLASS =
  "rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[var(--text-secondary)]";

interface BracketAuditSummaryProps {
  readonly assessment: BracketAssessment;
  /** The bracket the owner set by hand, or null (I-77 1.6). */
  readonly manualBracket: BracketLevel | null;
  /** The deck's target bracket, or null; a declared 5 adds the cEDH line (1.3). */
  readonly targetBracket: BracketLevel | null;
}

/** The labels, the result line and the lines about what the estimate leaves out. */
export function BracketAuditSummary({
  assessment,
  manualBracket,
  targetBracket,
}: BracketAuditSummaryProps) {
  const t = useTranslations("deck.bracketAudit");
  const tPath = useTranslations("builder.details.bracketPath");
  const declaresBracket5 = targetBracket === 5 || manualBracket === 5;
  return (
    <div className="space-y-1.5">
      <p className="flex flex-wrap gap-1.5">
        <span className={CHIP_CLASS}>{t("estimated")}</span>
        <span className={CHIP_CLASS}>{t("beta")}</span>
      </p>
      <ResultLine assessment={assessment} />
      <ComboCoverage assessment={assessment} />
      {manualBracket !== null && (
        <p>{t("manual", { bracket: manualBracket })}</p>
      )}
      {declaresBracket5 && <p>{tPath("cedhIntent")}</p>}
      <p className="text-xs text-[var(--text-secondary)]">
        {t("method", { version: assessment.methodVersion })}
      </p>
    </div>
  );
}

/**
 * "Estimate = the higher of the floor and the heuristic", naming the block
 * that decided (I-77 2.3); under 60 cards, the floor alone (2.6).
 */
function ResultLine({
  assessment,
}: {
  readonly assessment: BracketAssessment;
}) {
  const t = useTranslations("deck.bracketAudit.result");
  const { floor, estimate, decidedBy, heuristicPart } = assessment;
  const line =
    heuristicPart.kind === "tooFewCards"
      ? t("floorsOnly", { floor, estimate })
      : t(decidedBy, { floor, estimate, heuristic: heuristicPart.reading });
  return <p className="font-semibold text-[var(--text-primary)]">{line}</p>;
}

/**
 * Without combo data the estimate says so, and the audit says it is
 * incomplete: it is never shown as complete (I-77 4.3).
 */
function ComboCoverage({
  assessment,
}: {
  readonly assessment: BracketAssessment;
}) {
  const t = useTranslations("deck.bracketAudit");
  const { comboSource, complete } = assessment;
  return (
    <>
      {comboSource.kind !== "commanderSpellbook" && (
        <p>{t(WITHOUT_COMBOS_KEY[comboSource.kind])}</p>
      )}
      {!complete && (
        <p className="font-semibold text-[var(--text-primary)]">
          {t("incomplete")}
        </p>
      )}
    </>
  );
}
