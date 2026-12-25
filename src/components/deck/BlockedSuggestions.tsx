"use client";

import { useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { CardSuggestion } from "@/hooks/useAISuggestions";
import {
  getSuggestionLegality,
  type LegalityFailure,
} from "@/lib/ai/suggestion-review";

interface Props {
  readonly suggestions: readonly CardSuggestion[];
}

/** Presents hard legality failures separately from optional strategic advice. */
export function BlockedSuggestions({ suggestions }: Props) {
  const t = useTranslations("deck.ai.legality");
  const formatName = useTranslations("deck.format.name");
  const reasonText = (reason: LegalityFailure): string =>
    reason.kind === "formatLegality"
      ? t("formatLegality", { format: formatName(reason.format) })
      : t(reason.kind);
  if (suggestions.length === 0) return null;
  return (
    <section
      aria-label={t("title")}
      className="space-y-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)] p-2"
    >
      <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium text-[var(--tone-danger)]">
        <StatusIcon status="error" />
        {t("title")}
      </div>
      <p className="text-[0.6875rem] leading-relaxed text-[var(--text-secondary)]">
        {t("description")}
      </p>
      {suggestions.map((suggestion) => {
        const legality = getSuggestionLegality(suggestion.evidence);
        if (legality.status !== "blocked") return null;
        return (
          <div
            key={suggestion.name}
            className="rounded-md bg-[var(--background)] px-2 py-1.5"
          >
            <p className="text-xs font-medium text-[var(--text-primary)]">
              {suggestion.name}
            </p>
            <p className="text-[0.6875rem] text-[var(--tone-danger)]">
              {legality.reasons.map(reasonText).join(" · ")}
            </p>
          </div>
        );
      })}
    </section>
  );
}
