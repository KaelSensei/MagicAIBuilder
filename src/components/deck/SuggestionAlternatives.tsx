"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { StatusIcon } from "@/components/ui/StatusIcon";
import type { CardAlternative } from "@/hooks/useAISuggestions";
import { ModelReasoning } from "./ModelReasoning";
import { SuggestionEvidenceDetails } from "./SuggestionEvidenceDetails";
import { cardStanding, type JudgingDeck } from "@/lib/ai/suggestion-standing";
import { cutCardName } from "@/lib/ai/rejection-rule-card-name";
import { useRefusalText } from "./use-refusal-text";

/**
 * The glyph of a pick button. A card the rules refuse shows the error icon, not
 * the "+" of a card that can be added, so its hue is not the only sign (I-49
 * requirement 2.5).
 */
function PickGlyph({
  isBlocked,
  isPicked,
}: {
  readonly isBlocked: boolean;
  readonly isPicked: boolean;
}) {
  if (isBlocked) return <StatusIcon status="error" />;
  return isPicked ? "✓" : <Plus className="h-3 w-3" />;
}

/** Picks an alternative for the change; disabled when the rules refuse its card. */
function PickAlternative({
  label,
  isBlocked,
  isPicked,
  onPick,
}: {
  readonly label: string;
  readonly isBlocked: boolean;
  readonly isPicked: boolean;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={isBlocked}
      onClick={onPick}
      className={`flex h-6 w-6 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 shrink-0 items-center justify-center rounded-full text-[var(--on-accent)] disabled:cursor-not-allowed disabled:bg-[var(--tone-danger-fill)] ${isPicked ? "bg-[var(--tone-success)]" : "bg-[var(--accent)]"}`}
      aria-label={label}
      aria-pressed={isPicked}
    >
      <PickGlyph isBlocked={isBlocked} isPicked={isPicked} />
    </button>
  );
}

/**
 * A suggestion's substitutes, folded away. Each is judged on its own: one the rules refuse says
 * which rule, and its button is disabled (I-02 slice 4).
 */
export function SuggestionAlternatives({
  alternatives,
  deck = null,
  addedCards,
  onAdd,
}: {
  readonly alternatives: readonly CardAlternative[];
  /** The deck on screen; left out, the answer alone is read. */
  readonly deck?: JudgingDeck | null;
  readonly addedCards: ReadonlySet<string>;
  readonly onAdd: (name: string) => void;
}) {
  const t = useTranslations("deck.ai");
  const refusalText = useRefusalText();
  if (alternatives.length === 0) return null;
  const judged = alternatives.map((alternative) => {
    const { status, reasons } = cardStanding(alternative, deck);
    return { alternative, isBlocked: status === "blocked", reasons };
  });
  const refusedCount = judged.filter(({ isBlocked }) => isBlocked).length;

  return (
    <details className="mt-2 rounded-md border border-dashed border-[var(--border)] px-2 py-1.5">
      <summary className="cursor-pointer [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:content-center text-[0.6875rem] font-medium text-[var(--accent-text)]">
        {t("alternativeCount", { count: alternatives.length })}
        {refusedCount > 0 &&
          ` · ${t("legality.refusedCount", { count: refusedCount })}`}
      </summary>
      <div className="mt-2 space-y-2">
        {judged.map(({ alternative, isBlocked, reasons }) => {
          const shownName = cutCardName(alternative.name);
          const isPicked = addedCards.has(alternative.name);
          // A toggle keeps its name and says its state through aria-pressed
          // (WAI-ARIA APG button pattern), as `SuggestionPickButton` does.
          const actionLabel = isBlocked
            ? t("legality.blockedAction", { name: shownName })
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
                      {shownName}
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
                  {isBlocked && (
                    <p className="mt-0.5 text-[0.6875rem] text-[var(--tone-danger)]">
                      {t("legality.refusedAlternative", {
                        rules: refusalText(reasons),
                      })}
                    </p>
                  )}
                </div>
                <PickAlternative
                  label={actionLabel}
                  isBlocked={isBlocked}
                  isPicked={isPicked}
                  onPick={() => onAdd(alternative.name)}
                />
              </div>
              {!isBlocked && alternative.evidence && (
                <SuggestionEvidenceDetails evidence={alternative.evidence} />
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
