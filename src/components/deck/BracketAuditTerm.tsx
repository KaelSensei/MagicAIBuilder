"use client";
/**
 * One heuristic term in the bracket audit: its score, each input with its
 * count and badge, the value each bound line compares (removal's weighted
 * count, not its inputs), its bounds, and its cards with the rule that placed each
 * or "placed by you" (I-77 requirements 2.2, 2.4, 2.5 and 3.2). Each bound line
 * says how a value equal to a bound reads: it does not pass a rising bound and
 * passes a falling one (`boundsPassed` in `bracket-terms.ts`).
 *
 * Deck building (ui). It words a `BracketTerm` and computes nothing. An
 * input several terms read is marked in each of them.
 *
 * @module deck/BracketAuditTerm
 */
import { Fragment, useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type {
  BracketTerm,
  TermCard,
  TermMeasure,
} from "@/lib/deck/bracket-assessment";
import { BracketCountValue } from "./BracketCountValue";
import { AUDIT_PAIRS_CLASS } from "./bracket-audit-layout";
import type { CountDetail } from "./use-bracket-count-detail";

interface BracketAuditTermProps {
  readonly term: BracketTerm;
  /** The measures more than one term reads (`HeuristicPart.sharedInputs`). */
  readonly sharedInputs: readonly TermMeasure[];
  /** What a board wipe counts for in weighted removal (`HeuristicPart.boardWipeWeight`). */
  readonly boardWipeWeight: number;
  readonly countDetail: CountDetail;
}

/** Shows one term, as a list item named by its heading. */
export function BracketAuditTerm({
  term,
  sharedInputs,
  boardWipeWeight,
  countDetail,
}: BracketAuditTermProps) {
  const t = useTranslations("deck.bracketAudit");
  const tTerm = useTranslations("deck.bracket.dimension");
  const format = useFormatter();
  const headingId = useId();
  return (
    <li
      aria-labelledby={headingId}
      className="space-y-1 rounded-md border border-[var(--border)] p-2"
    >
      <h4 id={headingId} className="font-medium text-[var(--text-primary)]">
        {t("heuristic.termTitle", { term: tTerm(term.key), score: term.score })}
      </h4>
      <dl className={AUDIT_PAIRS_CLASS}>
        {term.inputs.map((input) => (
          <Fragment key={input.name}>
            <dt className="text-[var(--text-secondary)]">
              {t(`measure.${input.name}`)}
            </dt>
            <dd>
              <BracketCountValue
                count={input.count}
                certainty={input.certainty}
                detail={countDetail(input.name, input.certainty)}
                shared={sharedInputs.includes(input.name)}
              />
            </dd>
          </Fragment>
        ))}
      </dl>
      <ul className="text-xs text-[var(--text-secondary)]">
        {term.thresholds.map((threshold) => (
          <li key={threshold.measure}>
            {t(`heuristic.bounds.${threshold.direction}`, {
              measure: t(`measure.${threshold.measure}`, {
                weight: boardWipeWeight,
              }),
              // The value the bounds compare, weighted where the term weighs it (removal).
              value: format.number(threshold.value, {
                maximumFractionDigits: 2,
              }),
              bounds: threshold.bounds
                .map((bound) => format.number(bound))
                .join(" / "),
              // One bound reads "bound", several "bounds" (win conditions have one).
              boundCount: threshold.bounds.length,
            })}
          </li>
        ))}
      </ul>
      {term.placedByOwner > 0 && (
        <p>{t("heuristic.placedByOwner", { count: term.placedByOwner })}</p>
      )}
      <TermCards cards={term.cards} />
    </li>
  );
}

/** A key no other card line of the term holds: a card may be read by two rules. */
function cardKey(card: TermCard): string {
  return card.by === "rule"
    ? `${card.cardId}:${card.ruleId}`
    : `${card.cardId}:owner`;
}

/** The term's cards, each with the rule that placed it or "placed by you". */
function TermCards({ cards }: { readonly cards: readonly TermCard[] }) {
  const t = useTranslations("deck.bracketAudit");
  if (cards.length === 0) {
    return <p className="text-[var(--text-secondary)]">{t("noCards")}</p>;
  }
  return (
    <ul className="space-y-0.5">
      {cards.map((card) => (
        <li key={cardKey(card)}>
          {card.by === "rule"
            ? t("heuristic.cardByRule", {
                name: card.name,
                ruleId: card.ruleId,
              })
            : t("heuristic.cardByOwner", { name: card.name })}
        </li>
      ))}
    </ul>
  );
}
