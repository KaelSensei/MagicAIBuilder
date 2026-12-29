"use client";
/**
 * The suggestions the site's own check refuses, each with the rules that refuse it and no way to
 * add it (I-02 requirement 2.2). Its alternatives, judged on their own, can still be added.
 *
 * AI copilot (ui), loaded with the suggestions panel. Not responsible for the verdict
 * (`suggestion-standing`).
 *
 * @module components/deck/BlockedSuggestions
 */
import { useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cutCardName } from "@/lib/ai/rejection-rule-card-name";
import { cardStanding, type JudgingDeck } from "@/lib/ai/suggestion-standing";
import type { CardSuggestion } from "@/lib/ai/suggestion-types";
import { SuggestionAlternatives } from "./SuggestionAlternatives";
import { useRefusalText } from "./use-refusal-text";

interface Props {
  readonly suggestions: readonly CardSuggestion[];
  /** The deck on screen; left out, the answer alone is read. */
  readonly deck?: JudgingDeck | null;
  /** True once the whole answer is here and holds nothing that can be added. */
  readonly isAnswerRefused?: boolean;
  /** The names picked for the change, and how an alternative is picked. */
  readonly addedCards?: ReadonlySet<string>;
  readonly onAdd?: (name: string) => void;
}

const NONE_PICKED: ReadonlySet<string> = new Set();

/** Renders nothing when no suggestion given is refused. */
export function BlockedSuggestions({
  suggestions,
  deck = null,
  isAnswerRefused = false,
  addedCards = NONE_PICKED,
  onAdd,
}: Props) {
  const t = useTranslations("deck.ai.legality");
  const refusalText = useRefusalText();
  const refused = suggestions.flatMap((suggestion) => {
    const { status, reasons } = cardStanding(suggestion, deck);
    return status === "blocked" ? [{ suggestion, reasons }] : [];
  });
  if (refused.length === 0) return null;
  return (
    <section
      aria-label={t("title")}
      className="space-y-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)] p-2"
    >
      <div className="flex items-center gap-1.5 text-[0.6875rem] font-medium text-[var(--tone-danger)]">
        <StatusIcon status="error" />
        {t("title")}
      </div>
      {isAnswerRefused && (
        <p className="text-xs text-[var(--text-primary)]">{t("noneFits")}</p>
      )}
      <p className="text-[0.6875rem] leading-relaxed text-[var(--text-secondary)]">
        {t("description")}
      </p>
      {refused.map(({ suggestion, reasons }) => (
        <div
          key={suggestion.name}
          className="rounded-md bg-[var(--background)] px-2 py-1.5"
        >
          {/* An unknown name is the model's own text, of any length: plain text, cut. */}
          <p className="text-xs font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">
            {cutCardName(suggestion.name)}
          </p>
          <p className="text-[0.6875rem] text-[var(--tone-danger)]">
            {refusalText(reasons)}
          </p>
          {onAdd && suggestion.alternatives && (
            <SuggestionAlternatives
              alternatives={suggestion.alternatives}
              deck={deck}
              addedCards={addedCards}
              onAdd={onAdd}
            />
          )}
        </div>
      ))}
    </section>
  );
}
