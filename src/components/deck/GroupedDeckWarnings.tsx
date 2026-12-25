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
import { groupDeckWarnings } from "@/lib/deck/warning-groups";
import { deckWarningText } from "./deck-warning-text";

interface GroupedDeckWarningsProps {
  /** The warnings of `BracketScore.warnings`, grouped by their kind. */
  readonly warnings: readonly DeckWarning[];
  /** Strategy suggestions already in the player's language, listed after the grouped ones. */
  readonly strategyNotes?: readonly string[];
}

interface WarningSectionProps {
  readonly title: string;
  readonly warnings: readonly string[];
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
        {warnings.map((warning) => (
          <li key={warning} className="text-xs text-[var(--text-secondary)]">
            {warning}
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
  const textsOf = (group: readonly DeckWarning[]) =>
    group.map((warning) => deckWarningText(tWarning, warning));
  const strategy = [...textsOf(groups.strategy), ...strategyNotes];
  const advice = textsOf(groups.advice);

  return (
    <div className="space-y-2.5">
      <WarningSection
        title={t("bracket.warningGroups.legality")}
        warnings={textsOf(groups.legality)}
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
