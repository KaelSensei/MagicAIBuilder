"use client";
/**
 * The bracket badge's warnings, grouped by the action each asks for: legality
 * errors first, as an alert, then the optional strategy suggestions and
 * advice.
 *
 * Deck building (ui), inside `BracketWarnings`. The warnings of `scoreBracket`
 * are grouped by their kind (`groupDeckWarnings`) and worded in the player's
 * language (`deckWarningText`); a strategy note that comes already worded, such
 * as the target mismatch (I-77 11.3), joins the strategy group after them.
 * A warning about a rule of the game or a bracket carries its "Why?" (I-27
 * slices 3 and 5).
 *
 * @module deck/GroupedDeckWarnings
 */
import { useTranslations } from "next-intl";
import {
  STATUS_TEXT_CLASS,
  StatusIcon,
  type Status,
} from "@/components/ui/StatusIcon";
import type { DeckWarning } from "@/lib/deck/deck-warning";
import type { WarningClass } from "@/lib/deck/explained-rules";
import { groupDeckWarnings } from "@/lib/deck/warning-groups";
import { deckWarningText } from "./deck-warning-text";
import { WarningWhy } from "./WarningWhy";

interface GroupedDeckWarningsProps {
  /** The warnings of `BracketScore.warnings`, grouped by their kind. */
  readonly warnings: readonly DeckWarning[];
  /** Strategy suggestions already in the player's language, listed after the grouped ones. */
  readonly strategyNotes?: readonly WarningLine[];
}

/** One line of a section, in the player's language. */
export interface WarningLine {
  readonly text: string;
  /** The warning's class, whose rule the line can explain. */
  readonly kind: WarningClass;
}

interface WarningSectionProps {
  readonly title: string;
  readonly warnings: readonly WarningLine[];
  readonly status: Exclude<Status, "ok">;
  readonly blocking?: boolean;
}

function WarningSection({ title, warnings, status, blocking = false }: WarningSectionProps) {
  if (warnings.length === 0) return null;

  return (
    <section
      className={blocking ? "space-y-1 rounded-md border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)] p-2.5" : "space-y-1"}
      aria-label={title}
      role={blocking ? "alert" : undefined}
    >
      <h3 className={`flex items-center gap-1.5 text-xs font-medium ${STATUS_TEXT_CLASS[status]}`}>
        <StatusIcon status={status} />
        {title} ({warnings.length})
      </h3>
      <ul className="space-y-1 pl-5">
        {warnings.map(({ text, kind }) => (
          <li key={text} className="text-xs text-[var(--text-secondary)]">
            {text}
            {/* Only Commander decks have a bracket score, and so these warnings. */}
            <WarningWhy warning={kind} format="commander" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shows deck warnings grouped by required action instead of one undifferentiated list. */
export function GroupedDeckWarnings({
  warnings,
  strategyNotes = [],
}: GroupedDeckWarningsProps) {
  const t = useTranslations("deck");
  const tWarning = useTranslations("deck.deckWarning");
  const groups = groupDeckWarnings(warnings);
  const linesOf = (group: readonly DeckWarning[]): readonly WarningLine[] =>
    group.map((warning) => ({
      text: deckWarningText(tWarning, warning),
      kind: warning.kind,
    }));
  const strategy = [...linesOf(groups.strategy), ...strategyNotes];
  const advice = linesOf(groups.advice);

  return (
    <div className="space-y-2.5">
      <WarningSection
        title={t("bracket.warningGroups.legality")}
        warnings={linesOf(groups.legality)}
        status="error"
        blocking
      />
      {(strategy.length > 0 || advice.length > 0) && (
        <section className="space-y-2.5 border-t border-[var(--line)] pt-2.5" aria-label={t("bracket.warningGroups.optional")}>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {t("bracket.warningGroups.optional")}
          </p>
          <WarningSection title={t("bracket.warningGroups.strategy")} warnings={strategy} status="warn" />
          <WarningSection title={t("bracket.warningGroups.advice")} warnings={advice} status="info" />
        </section>
      )}
    </div>
  );
}
