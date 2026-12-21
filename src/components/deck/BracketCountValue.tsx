"use client";
/**
 * One count of the bracket audit with its badge: the number, the badge word
 * (Exact, Sourced or Estimated) and the sentence naming its source (I-77
 * requirements 3.1 to 3.4).
 *
 * Deck building (ui). Every count the audit shows goes through this one
 * component, so none goes without a badge. The badge is a visible word, not
 * a colour or a tooltip, so a keyboard or screen-reader user reads it too.
 *
 * @module deck/BracketCountValue
 */
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import type { Certainty } from "@/lib/deck/bracket-assessment";

/** The badge's border tells the three apart at a glance; the word carries the meaning. */
const BADGE_CLASS: Readonly<Record<Certainty, string>> = {
  exact: "border-emerald-500/60",
  sourced: "border-sky-500/60",
  estimated: "border-amber-500/60",
};

interface BracketCountValueProps {
  readonly count: number;
  readonly certainty: Certainty;
  /** The sentence naming the count's source, from `useBracketCountDetail`. */
  readonly detail: string;
  /** True when several terms read this input (I-77 2.4). */
  readonly shared?: boolean;
}

/** Shows a count, its badge and its source. */
export function BracketCountValue({
  count,
  certainty,
  detail,
  shared = false,
}: BracketCountValueProps) {
  const t = useTranslations("deck.bracketAudit");
  const format = useFormatter();
  return (
    <>
      <span className="font-semibold text-[var(--text-primary)]">
        {format.number(count, { maximumFractionDigits: 2 })}
      </span>{" "}
      <span
        className={cn(
          "inline-block rounded border px-1.5 text-[0.6875rem] font-medium leading-4 text-[var(--text-primary)]",
          BADGE_CLASS[certainty]
        )}
      >
        {t(`badge.${certainty}`)}
      </span>{" "}
      <span className="text-[var(--text-secondary)]">{detail}</span>
      {shared && (
        <>
          {" "}
          <span className="italic text-[var(--text-secondary)]">
            {t("heuristic.shared")}
          </span>
        </>
      )}
    </>
  );
}
