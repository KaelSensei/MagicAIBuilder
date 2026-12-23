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
import { AlertCircle, AlertTriangle, Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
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
  readonly tone: "red" | "amber" | "blue";
  readonly blocking?: boolean;
}

function WarningSection({ title, warnings, tone, blocking = false }: WarningSectionProps) {
  if (warnings.length === 0) return null;
  const Icon = { red: AlertCircle, amber: AlertTriangle, blue: Lightbulb }[tone];
  const color = { red: "text-red-400", amber: "text-amber-400", blue: "text-blue-400" }[tone];

  return (
    <section
      className={blocking ? "space-y-1 rounded-md border border-red-500/30 bg-red-500/10 p-2.5" : "space-y-1"}
      aria-label={title}
      role={blocking ? "alert" : undefined}
    >
      <h3 className={`flex items-center gap-1.5 text-xs font-medium ${color}`}>
        <Icon className="w-3.5 h-3.5 shrink-0" />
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
        tone="red"
        blocking
      />
      {(strategy.length > 0 || advice.length > 0) && (
        <section className="space-y-2.5 border-t border-[var(--line)] pt-2.5" aria-label={t("bracket.warningGroups.optional")}>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {t("bracket.warningGroups.optional")}
          </p>
          <WarningSection title={t("bracket.warningGroups.strategy")} warnings={strategy} tone="amber" />
          <WarningSection title={t("bracket.warningGroups.advice")} warnings={advice} tone="blue" />
        </section>
      )}
    </div>
  );
}
