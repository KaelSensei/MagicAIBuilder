"use client";

/**
 * The card sections of a deck comparison: the cards only one deck holds, the
 * quantity changes and the shared cards, with a copy button for each list a
 * player may take elsewhere (I-08, US-08-14-02).
 *
 * @module components/deck/ComparisonCardSections
 */
import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { DeckCardComparison } from "@/lib/deck/comparison";
import { copiesInBothDecks } from "@/lib/deck/comparison-text";
import { ComparisonCopyButton } from "./ComparisonCopyButton";

interface ComparisonCardSectionsProps {
  readonly cards: DeckCardComparison;
}

/** Lists what two decks share and do not share, section by section. */
export function ComparisonCardSections({ cards }: ComparisonCardSectionsProps) {
  const t = useTranslations("deck.comparison");
  const sharedCopies = useMemo(
    () => copiesInBothDecks(cards.shared),
    [cards.shared]
  );

  return (
    <div className="grid gap-5 md:grid-cols-3">
      <ComparisonList
        title={t("onlyFirst")}
        cards={cards.onlyLeft}
        copyAction={
          <ComparisonCopyButton
            label={t("copyOnlyFirst")}
            rows={cards.onlyLeft}
          />
        }
      />
      <ComparisonList
        title={t("onlySecond")}
        cards={cards.onlyRight}
        copyAction={
          <ComparisonCopyButton
            label={t("copyOnlySecond")}
            rows={cards.onlyRight}
          />
        }
      />
      <ComparisonList
        title={t("quantityChanges")}
        cards={cards.quantityChanges}
        showQuantities
      />
      <div className="flex items-center gap-1 text-sm text-[var(--text-secondary)] md:col-span-3">
        <p>{t("shared", { count: cards.shared.length })}</p>
        <ComparisonCopyButton label={t("copyShared")} rows={sharedCopies} />
      </div>
    </div>
  );
}

interface ComparisonListCard {
  readonly key: string;
  readonly name: string;
  readonly quantity?: number;
  readonly leftQuantity?: number;
  readonly rightQuantity?: number;
}

function ComparisonList({
  title,
  cards,
  copyAction,
  showQuantities = false,
}: {
  readonly title: string;
  readonly cards: readonly ComparisonListCard[];
  readonly copyAction?: ReactNode;
  readonly showQuantities?: boolean;
}) {
  return (
    <div>
      <div className="mb-2 flex min-h-7 items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
          {title}
        </h3>
        {copyAction}
      </div>
      {cards.length === 0 ? (
        <span className="text-sm text-[var(--text-secondary)]">—</span>
      ) : (
        <ul className="space-y-1 text-sm text-[var(--text-primary)]">
          {cards.map((card) => (
            <li key={card.key} className="flex justify-between gap-3">
              <span>{card.name}</span>
              <span className="tabular-nums text-[var(--text-secondary)]">
                {showQuantities
                  ? `${card.leftQuantity} → ${card.rightQuantity}`
                  : `×${card.quantity}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
