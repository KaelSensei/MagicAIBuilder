"use client";

import { ArrowRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { DeckCard } from "@/lib/deck/types";
import { buildSuggestionImpact } from "@/lib/ai/suggestion-impact";
import type { SuggestedName } from "@/lib/ai/suggestion-standing";
import { useGroupPriceText } from "./use-group-price-text";

interface Props {
  readonly currentCards: readonly DeckCard[];
  /** The picked suggestions and alternatives. */
  readonly additions: readonly SuggestedName[];
  readonly removals: readonly string[];
}

/**
 * One figure, before and after. The two values sit beside their label, and drop
 * to a line of their own when a price note is too long for the narrow panel.
 */
function Metric({
  label,
  before,
  after,
}: {
  readonly label: string;
  readonly before: string | number;
  readonly after: string | number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-md bg-[var(--surface)] px-2 py-1.5 text-[0.6875rem]">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <div className="ml-auto flex items-center gap-2">
        <span className="font-medium text-[var(--text-primary)]">{before}</span>
        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--text-secondary)]" />
        <span className="font-semibold text-[var(--accent-text)]">{after}</span>
      </div>
    </div>
  );
}

/**
 * Compares deterministic deck metrics before and after a reviewed AI proposal.
 * The price says how many copies have none, on each side, so adding a card
 * without a price never looks free (I-02, AC-02-05).
 */
export function SuggestionImpactPreview({
  currentCards,
  additions,
  removals,
}: Props) {
  const t = useTranslations("deck.ai.impact");
  const format = useFormatter();
  const priceText = useGroupPriceText();
  const impact = buildSuggestionImpact(
    currentCards.map((card) => ({
      name: card.name,
      quantity: card.quantity,
      manaValue: card.cmc,
      priceUsd: card.price,
    })),
    additions.map((addition) => ({
      name: addition.name,
      manaValue: addition.evidence?.manaValue ?? null,
      priceUsd: addition.evidence?.priceUsd ?? null,
      colorCompatible: addition.evidence?.colorCompatible ?? null,
      formatLegal: addition.evidence?.formatLegality?.legal ?? null,
      verified: addition.evidence?.verified ?? false,
    })),
    removals
  );
  const warningCount =
    impact.unverifiedAdditions +
    impact.incompatibleAdditions.length +
    impact.illegalAdditions.length;

  return (
    <section
      aria-label={t("title")}
      className="space-y-1.5 rounded-md border border-[var(--line)] p-2"
    >
      <p className="text-[0.6875rem] font-medium text-[var(--text-secondary)]">
        {t("title")}
      </p>
      <Metric
        label={t("cards")}
        before={impact.before.cards}
        after={impact.after.cards}
      />
      <Metric
        label={t("averageMana")}
        before={format.number(impact.before.averageManaValue, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
        after={format.number(impact.after.averageManaValue, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      />
      <Metric
        label={t("knownPrice")}
        before={priceText(impact.before.price)}
        after={priceText(impact.after.price)}
      />
      {warningCount > 0 && (
        <div className="flex items-start gap-1.5 pt-1 text-[0.6875rem] text-[var(--tone-warning)]">
          <StatusIcon status="warn" className="mt-0.5 h-3 w-3" />
          <span>{t("evidenceWarning", { count: warningCount })}</span>
        </div>
      )}
    </section>
  );
}
