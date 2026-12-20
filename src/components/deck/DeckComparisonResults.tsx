"use client";

import { useTranslations } from "next-intl";
import type {
  DeckCardComparison,
  DeckProfileComparison,
} from "@/lib/deck/comparison";
import { ComparisonCardSections } from "./ComparisonCardSections";
import { useGroupPriceText } from "./use-group-price-text";

interface DeckComparisonResultsProps {
  readonly comparison: {
    readonly cards: DeckCardComparison;
    readonly profile: DeckProfileComparison;
  };
}

export function DeckComparisonResults({
  comparison,
}: DeckComparisonResultsProps) {
  const t = useTranslations("deck.comparison");
  const deckPriceText = useGroupPriceText();

  return (
    <div className="mt-5 space-y-5">
      <div className="grid gap-2 sm:grid-cols-3">
        <ProfileMetric
          label={t("averageManaValue")}
          value={`${comparison.profile.leftAverageCmc} → ${comparison.profile.rightAverageCmc}`}
        />
        <ProfileMetric
          label={t("estimatedPrice")}
          value={`${deckPriceText(comparison.profile.leftPrice)} → ${deckPriceText(comparison.profile.rightPrice)}`}
        />
        <ProfileMetric
          label={t("uniqueColors")}
          value={`${comparison.profile.onlyLeftColors.join("") || "—"} → ${comparison.profile.onlyRightColors.join("") || "—"}`}
        />
      </div>
      {comparison.profile.roleDifferences.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            {t("roleDifferences")}
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {comparison.profile.roleDifferences.map((difference) => (
              <ProfileMetric
                key={difference.role}
                label={t(`roles.${difference.role}`)}
                value={`${difference.leftQuantity} → ${difference.rightQuantity}`}
              />
            ))}
          </div>
        </div>
      )}
      <ComparisonCardSections cards={comparison.cards} />
    </div>
  );
}

function ProfileMetric({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      <p className="text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );
}
