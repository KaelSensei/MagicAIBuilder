"use client";
/**
 * The "Heuristic part" block of the bracket audit: the cards counted, then
 * each term with its inputs, bounds, score and cards, and the sum as written
 * arithmetic, "(3 + 2 + 3 + 2 + 2) ÷ 5 = 2.4 → 2" (I-77 requirements 2.2,
 * 2.4, 2.5, 2.6 and 3.2).
 *
 * Deck building (ui). It words the assessment's heuristic part and computes
 * nothing. A list under 60 cards shows its card count and the sentence the
 * "To reach Bracket N" list uses, without terms: only the floors set its
 * estimate.
 *
 * @module deck/BracketAuditHeuristic
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type {
  BracketAssessment,
  HeuristicPart,
} from "@/lib/deck/bracket-assessment";
import { BracketAuditTerm } from "./BracketAuditTerm";
import { BracketCountValue } from "./BracketCountValue";
import { AUDIT_PAIRS_CLASS } from "./bracket-audit-layout";
import type { CountDetail } from "./use-bracket-count-detail";

interface BracketAuditHeuristicProps {
  readonly assessment: BracketAssessment;
  readonly countDetail: CountDetail;
}

/** Shows the heuristic part, or why a short list has none. */
export function BracketAuditHeuristic({
  assessment,
  countDetail,
}: BracketAuditHeuristicProps) {
  const t = useTranslations("deck.bracketAudit.heuristic");
  const tPath = useTranslations("builder.details.bracketPath");
  const headingId = useId();
  const { heuristicPart } = assessment;
  const { deckSize } = heuristicPart;
  return (
    <section aria-labelledby={headingId} className="space-y-2">
      <h3
        id={headingId}
        className="text-sm font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h3>
      <p className="text-[var(--text-secondary)]">{t("intro")}</p>
      <dl className={AUDIT_PAIRS_CLASS}>
        <dt className="text-[var(--text-secondary)]">{t("deckSize")}</dt>
        <dd>
          <BracketCountValue
            count={deckSize.count}
            certainty={deckSize.certainty}
            detail={countDetail("deckSize", deckSize.certainty)}
          />
        </dd>
      </dl>
      {heuristicPart.kind === "tooFewCards" ? (
        <p>{tPath("tooFewCards", { count: deckSize.count })}</p>
      ) : (
        <ScoredTerms heuristicPart={heuristicPart} countDetail={countDetail} />
      )}
    </section>
  );
}

/** The five terms, then their mean written out. */
function ScoredTerms({
  heuristicPart,
  countDetail,
}: {
  readonly heuristicPart: HeuristicPart;
  readonly countDetail: CountDetail;
}) {
  const t = useTranslations("deck.bracketAudit.heuristic");
  const { terms } = heuristicPart;
  return (
    <>
      <ul className="space-y-2">
        {terms.map((term) => (
          <BracketAuditTerm
            key={term.key}
            term={term}
            sharedInputs={heuristicPart.sharedInputs}
            boardWipeWeight={heuristicPart.boardWipeWeight}
            countDetail={countDetail}
          />
        ))}
      </ul>
      <p className="font-semibold text-[var(--text-primary)]">
        {t("sum", {
          scores: terms.map((term) => term.score).join(" + "),
          termCount: terms.length,
          mean: heuristicPart.heuristic,
          reading: heuristicPart.reading,
        })}
      </p>
    </>
  );
}
