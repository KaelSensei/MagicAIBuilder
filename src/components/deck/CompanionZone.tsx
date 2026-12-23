"use client";

import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CardTooltip } from "@/components/card/CardTooltip";
import {
  companionsWorkIn,
  detectCompanionConditionFromDeckCard,
  getCompanionDeckWarnings,
} from "@/lib/deck/companion";
import { isCompanionOutsideColorIdentity } from "@/lib/deck/color-identity";
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { useDeckStore } from "@/lib/deck/store";
import { companionRuleText } from "./companion-rule-text";
import { deckWarningText } from "./deck-warning-text";

/**
 * Tag renderers for `t.rich`.
 *
 * Defined at module scope rather than inline: a renderer written in the render
 * body is a new function identity on every render, and Sonar reads it as a
 * component defined inside a component.
 */
const RICH_TAGS = {
  strong: (chunks: ReactNode) => (
    <span className="text-[var(--text-primary)] font-medium">{chunks}</span>
  ),
};

interface CompanionZoneProps {
  readonly deck: Deck;
  /** When grid view, companion art is shown in the main deck tile row; hide duplicate name here. */
  readonly deckViewMode?: "grid" | "list";
}

/**
 * Shows the deck's Companion (outside the 99), its rule summary, validation hints, and clear.
 */
export function CompanionZone({ deck, deckViewMode }: CompanionZoneProps) {
  const t = useTranslations("deck");
  const tRule = useTranslations("deck.companion.rule");
  const tWarning = useTranslations("deck.deckWarning");
  const setCompanion = useDeckStore((s) => s.setCompanion);
  const companion = deck.companion;
  const works = companionsWorkIn(deck.format);

  const condition = useMemo(
    () => (companion ? detectCompanionConditionFromDeckCard(companion) : null),
    [companion]
  );

  const warnings = useMemo(() => getCompanionDeckWarnings(deck), [deck]);
  const hasColorViolation = useMemo(() => isCompanionOutsideColorIdentity(deck), [deck]);

  if (!companion) {
    // The hint names the search's Companion button, which waits for a commander
    // and which a format without one does not have (`BuilderNameSearchModeBar`).
    // A phone gives the line to the cards: its search says it, once Companion is on.
    const canChoose =
      deck.commander !== null &&
      getFormatConfig(deck.format).hasCommander &&
      works;
    if (!canChoose) return null;
    return (
      <p className="border-b border-[var(--line)] px-4 py-2 text-xs leading-5 text-[var(--text-secondary)] max-sm:hidden">
        {t.rich("companion.emptyHint", RICH_TAGS)}
      </p>
    );
  }

  return (
    <div className={`px-4 py-2.5 border-b ${hasColorViolation ? "border-red-500/40 bg-red-500/5" : "border-[var(--line)]"}`}>
      <div className="flex items-start justify-between gap-2 mb-1">
        <p className="text-xs text-[var(--text-secondary)]">
          {t("companion.title")}{" "}
          <span className="text-[0.6875rem] normal-case opacity-70">{t("companion.zoneHint")}</span>
        </p>
        <button
          type="button"
          onClick={() => void setCompanion(null)}
          className="text-[0.6875rem] px-1.5 py-0.5 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:border-red-500/50 hover:text-red-400 transition-colors shrink-0"
        >
          {t("companion.clear")}
        </button>
      </div>
      {deckViewMode !== "grid" && (
        <CardTooltip card={companion}>
          <span className="text-sm text-[var(--text-primary)] font-medium cursor-default hover:text-[var(--accent-text)] transition-colors">
            {companion.name}
          </span>
        </CardTooltip>
      )}
      {works && condition && (
        <p className="text-[0.6875rem] text-[var(--text-secondary)] mt-1.5 leading-snug">{companionRuleText(tRule, condition)}</p>
      )}
      {warnings.length > 0 && (
        <ul className={`mt-2 space-y-1 text-[0.6875rem] leading-snug list-disc pl-3.5 ${hasColorViolation ? "text-red-400" : "text-amber-400/95"}`}>
          {warnings.map((warning) => (
            <li key={warning.kind}>{deckWarningText(tWarning, warning)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
