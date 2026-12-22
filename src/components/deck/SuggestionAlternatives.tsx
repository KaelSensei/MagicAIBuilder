"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import type { CardAlternative } from "@/hooks/useAISuggestions";
import { ModelReasoning } from "./ModelReasoning";
import { SuggestionEvidenceDetails } from "./SuggestionEvidenceDetails";
import { getSuggestionLegality } from "@/lib/ai/suggestion-review";

export function SuggestionAlternatives({
  alternatives,
  addedCards,
  onAdd,
}: {
  readonly alternatives: readonly CardAlternative[];
  readonly addedCards: ReadonlySet<string>;
  readonly onAdd: (name: string) => void;
}) {
  const t = useTranslations("deck.ai");
  if (alternatives.length === 0) return null;

  return (
    <details className="mt-2 rounded-md border border-dashed border-[var(--border)] px-2 py-1.5">
      <summary className="cursor-pointer text-[0.6875rem] font-medium text-[var(--accent-text)]">
        {t("alternativeCount", { count: alternatives.length })}
      </summary>
      <div className="mt-2 space-y-2">
        {alternatives.map((alternative) => {
          const isBlocked =
            getSuggestionLegality(alternative.evidence).status === "blocked";
          const isPicked = addedCards.has(alternative.name);
          // A toggle keeps its name and says its state through aria-pressed
          // (WAI-ARIA APG button pattern), as `SuggestionPickButton` does.
          const actionLabel = isBlocked
            ? t("legality.blockedAction", { name: alternative.name })
            : t("addCard", { name: alternative.name });
          return (
            <div
              key={`${alternative.dimension}-${alternative.name}`}
              className="rounded-md bg-[var(--background)] p-2"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[0.6875rem] font-medium text-[var(--text-primary)]">
                      {alternative.name}
                    </span>
                    <span className="rounded bg-[var(--accent)]/10 px-1.5 py-0.5 text-[0.6875rem] font-medium text-[var(--accent-text)]">
                      {t(
                        `alternative${alternative.dimension.charAt(0).toUpperCase()}${alternative.dimension.slice(1)}`
                      )}
                    </span>
                  </div>
                  <ModelReasoning
                    text={alternative.reason}
                    className="mt-0.5 text-[0.6875rem] leading-tight text-[var(--text-secondary)]"
                  />
                </div>
                <button
                  type="button"
                  disabled={isBlocked}
                  onClick={() => onAdd(alternative.name)}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--on-accent)] disabled:cursor-not-allowed disabled:bg-red-500/40 ${isPicked ? "bg-[var(--tone-success)]" : "bg-[var(--accent)]"}`}
                  aria-label={actionLabel}
                  aria-pressed={isPicked}
                >
                  {isPicked ? (
                    "✓"
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                </button>
              </div>
              {alternative.evidence && (
                <SuggestionEvidenceDetails evidence={alternative.evidence} />
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
