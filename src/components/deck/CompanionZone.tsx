"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { CardTooltip } from "@/components/card/CardTooltip";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { STATUS_TEXT_CLASS, StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import {
  companionsWorkIn,
  detectCompanionConditionFromDeckCard,
  getCompanionDeckWarnings,
} from "@/lib/deck/companion";
import { isCompanionOutsideColorIdentity } from "@/lib/deck/color-identity";
import type { Deck } from "@/lib/deck/types";
import { useDeckStore } from "@/lib/deck/store";
import { companionRuleText } from "./companion-rule-text";
import { deckWarningText } from "./deck-warning-text";

interface CompanionZoneProps {
  readonly deck: Deck;
  /** When grid view, companion art is shown in the main deck tile row; hide duplicate name here. */
  readonly deckViewMode?: "grid" | "list";
}

/**
 * Shows the deck's Companion (outside the 99), its rule summary, validation hints, and clear.
 * Nothing without a companion: the search says how to choose one (`CompanionPickHint`).
 */
export function CompanionZone({ deck, deckViewMode }: CompanionZoneProps) {
  const t = useTranslations("deck");
  const tRule = useTranslations("deck.companion.rule");
  const tWarning = useTranslations("deck.deckWarning");
  const setCompanion = useDeckStore((s) => s.setCompanion);
  const companion = deck.companion;
  const companionName = useLocalizedDeckName(companion?.name ?? "");
  const works = companionsWorkIn(deck.format);

  const condition = useMemo(
    () => (companion ? detectCompanionConditionFromDeckCard(companion) : null),
    [companion]
  );

  const warnings = useMemo(() => getCompanionDeckWarnings(deck), [deck]);
  const hasColorViolation = useMemo(() => isCompanionOutsideColorIdentity(deck), [deck]);

  if (!companion) return null;
  const status = hasColorViolation ? "error" : "warn";

  return (
    <div className={`px-4 py-2.5 border-b ${hasColorViolation ? "border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)]" : "border-[var(--line)]"}`}>
      <div className="flex items-start justify-between gap-2 mb-1">
        <p className="text-xs text-[var(--text-secondary)]">
          {t("companion.title")}{" "}
          <span className="text-[0.6875rem] normal-case opacity-70">{t("companion.zoneHint")}</span>
        </p>
        <button
          type="button"
          onClick={() => void setCompanion(null)}
          className="text-[0.6875rem] px-1.5 py-0.5 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--tone-danger-border)] hover:text-[var(--tone-danger)] transition-colors shrink-0"
        >
          {t("companion.clear")}
        </button>
      </div>
      {deckViewMode !== "grid" && (
        <CardTooltip card={companion}>
          <span
            data-deck-card={companion.id}
            className="text-sm text-[var(--text-primary)] font-medium cursor-default hover:text-[var(--accent-text)] transition-colors"
          >
            {companionName}
          </span>
        </CardTooltip>
      )}
      {works && condition && (
        <p className="text-[0.6875rem] text-[var(--text-secondary)] mt-1.5 leading-snug">{companionRuleText(tRule, condition)}</p>
      )}
      {warnings.length > 0 && (
        <div
          className={cn(
            "mt-2 flex items-start gap-1.5 text-[0.6875rem] leading-snug",
            STATUS_TEXT_CLASS[status]
          )}
        >
          <StatusIcon status={status} />
          <ul className="min-w-0 list-disc space-y-1 pl-3.5">
            {warnings.map((warning) => (
              <li key={warning.kind}>{deckWarningText(tWarning, warning)}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
