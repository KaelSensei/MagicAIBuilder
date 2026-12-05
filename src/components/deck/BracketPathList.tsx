"use client";
/**
 * The "To reach Bracket N" list: what stands between a Commander deck's
 * estimated bracket and the target the player picked (I-77 slice 4,
 * requirements 5.1 to 5.4).
 *
 * Context: deck building (ui), under the target picker in `DeckDetailsPanel`.
 * It reads the assessment the panel computed once with
 * `useDeckBracketAssessment`, so the list and the Rule 0 sheet's calculated
 * column read the same estimate. A lookup still pending says the combo floor
 * is being checked, and a failed one says it was not checked (4.3, issue
 * #1840). Every line is a sentence, never a colour alone, and the bracket is
 * called "estimated", never "your bracket" (1.2). Its `id`,
 * `bracket-estimate`, is the anchor the calculated column links to.
 *
 * Not responsible for: computing the assessment, the audit view and the badge
 * (`BracketIndicator`, slice 2), or saving the target.
 *
 * @module deck/BracketPathList
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import {
  pathToBracket,
  type BracketPathLine,
} from "@/lib/deck/path-to-bracket";
import type { Deck } from "@/lib/deck/types";
import { useBracketPathText } from "./use-bracket-path-text";

/** A key no other line of the same list holds: a kind repeats only per rule or term. */
function lineKey(line: BracketPathLine): string {
  switch (line.kind) {
    case "restrictionFloor":
      return `${line.kind}-${line.rule}`;
    case "term":
    case "termOutOfReach":
      return `${line.kind}-${line.key}`;
    default:
      return line.kind;
  }
}

interface BracketPathListProps {
  /** The store's active deck; its `targetBracket` is the target. */
  readonly deck: Deck;
  /** The deck's assessment from `useDeckBracketAssessment`; null renders nothing. */
  readonly assessment: BracketAssessment | null;
}

/** Lists what stands between the deck's estimate and its target bracket. */
export function BracketPathList({ deck, assessment }: BracketPathListProps) {
  const t = useTranslations("builder.details.bracketPath");
  const headingId = useId();
  const lineText = useBracketPathText(deck.targetBracket);
  if (assessment === null) return null;

  const lines = pathToBracket(assessment, deck.targetBracket);
  return (
    <section
      id="bracket-estimate"
      aria-labelledby={headingId}
      className="space-y-1 border-b border-[var(--border)] px-3 py-2 text-xs"
    >
      <h3 id={headingId} className="font-medium text-[var(--text-primary)]">
        {t("title", { target: deck.targetBracket })}
      </h3>
      <p className="text-[var(--text-secondary)]">
        {t("estimate", { estimate: assessment.estimate })}
      </p>
      <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
        {lines.map((line) => (
          <li key={lineKey(line)}>{lineText(line)}</li>
        ))}
      </ul>
    </section>
  );
}
