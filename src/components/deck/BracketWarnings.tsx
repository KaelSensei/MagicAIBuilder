"use client";
/**
 * The warnings under the bracket badge: the deck's legality errors and the
 * optional advice `scoreBracket` gives, with the target mismatch among the
 * strategy suggestions, which the player can fold away.
 *
 * Deck building (ui), inside `BracketIndicator`. A changed list of warnings
 * comes back into view even after the player folded the last one away; the
 * score itself never depends on it. The target mismatch is worded here, in
 * the player's language, from the two numbers it names (I-77 11.3);
 * `GroupedDeckWarnings` words the others (I-04 AC-04-07).
 *
 * @module deck/BracketWarnings
 */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { DeckWarning } from "@/lib/deck/deck-warning";
import type { TargetMismatch } from "@/lib/deck/target-mismatch";
import { GroupedDeckWarnings, type WarningLine } from "./GroupedDeckWarnings";

interface BracketWarningsProps {
  /** The warnings of `BracketScore.warnings`. */
  readonly warnings: readonly DeckWarning[];
  /** The estimate above the target, from `targetMismatch`; null adds no warning. */
  readonly mismatch: TargetMismatch | null;
}

/**
 * Shows the warnings, or a one-line toggle once the player folded them away;
 * nothing when there is no warning and no mismatch.
 */
export function BracketWarnings({ warnings, mismatch }: BracketWarningsProps) {
  const t = useTranslations("deck");
  const [dismissed, setDismissed] = useState(false);
  const strategyNotes: readonly WarningLine[] = mismatch
    ? [
        {
          text: t("bracket.targetMismatch", {
            estimate: mismatch.estimate,
            target: mismatch.target,
          }),
          kind: "targetMismatch",
        },
      ]
    : [];
  const shownCount = warnings.length + strategyNotes.length;
  const warningKey = JSON.stringify([warnings, mismatch]);

  // Bring new or changed warnings back into view without changing the
  // deterministic score calculation itself.
  useEffect(() => {
    setDismissed(false);
  }, [warningKey]);

  if (shownCount === 0) return null;
  if (dismissed) {
    return (
      <div className="border-t border-[var(--line)] pt-3">
        <button
          type="button"
          onClick={() => setDismissed(false)}
          className="flex w-full items-center gap-1.5 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          aria-label={t("banlist.toggleWarnings")}
        >
          <StatusIcon status="warn" />
          <span>{t("bracket.warnings")}</span>
          <span className="ml-auto">{shownCount}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-1.5 border-t border-[var(--line)] pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-secondary)]">
          {t("bracket.warnings")}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] transition-colors"
          aria-label={t("banlist.dismissWarnings")}
          title={t("banlist.dismissWarnings")}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <GroupedDeckWarnings warnings={warnings} strategyNotes={strategyNotes} />
    </div>
  );
}
