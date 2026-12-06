"use client";
/**
 * What the bracket estimate cannot see: the cards no rule classifies, named
 * so none is dropped, and the fixed list of blind spots of any list (I-77
 * requirements 4.1 and 4.2).
 *
 * Deck building (ui). It words the assessment's `unclassified` and
 * `blindSpots` and computes nothing.
 *
 * @module deck/BracketAuditBlindSpots
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { BracketAuditCardNames } from "./BracketAuditCardNames";

const HEADING_CLASS = "text-sm font-semibold text-[var(--text-primary)]";

/** The unclassified cards, then the blind spots. */
export function BracketAuditBlindSpots({
  assessment,
}: {
  readonly assessment: BracketAssessment;
}) {
  const t = useTranslations("deck.bracketAudit");
  const unclassifiedId = useId();
  const blindSpotsId = useId();
  const { unclassified } = assessment;
  return (
    <>
      <section aria-labelledby={unclassifiedId} className="space-y-1">
        <h3 id={unclassifiedId} className={HEADING_CLASS}>
          {t("unclassified.title")}
        </h3>
        {unclassified.length === 0 ? (
          <p className="text-[var(--text-secondary)]">
            {t("unclassified.none")}
          </p>
        ) : (
          <BracketAuditCardNames names={unclassified} />
        )}
      </section>
      <section aria-labelledby={blindSpotsId} className="space-y-1">
        <h3 id={blindSpotsId} className={HEADING_CLASS}>
          {t("blindSpots.title")}
        </h3>
        <ul className="list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
          {assessment.blindSpots.map((blindSpot) => (
            <li key={blindSpot}>{t(`blindSpots.${blindSpot}`)}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
