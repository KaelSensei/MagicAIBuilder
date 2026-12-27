"use client";

/**
 * The card sections of a deck comparison: the cards only one deck holds, the
 * quantity changes, the cards moved to another zone and the shared cards, with a copy button for each list a
 * player may take elsewhere (I-08, US-08-14-02).
 *
 * @module components/deck/ComparisonCardSections
 */
import { useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type {
  DeckCardComparison,
  MovedDeckComparisonCard,
} from "@/lib/deck/comparison";
import {
  filterComparisonByColors,
  hiddenCardCount,
  type ComparisonColor,
} from "@/lib/deck/comparison-color-filter";
import { copiesInBothDecks } from "@/lib/deck/comparison-text";
import { ComparisonColorFilter } from "./ComparisonColorFilter";
import { ComparisonCopyButton } from "./ComparisonCopyButton";

/** What a comparison calls the cards only one deck holds. */
export interface ComparisonSectionLabels {
  readonly onlyFirst: string;
  readonly onlySecond: string;
  /** The names of the two copy buttons. */
  readonly copyOnlyFirst: string;
  readonly copyOnlySecond: string;
}

interface ComparisonCardSectionsProps {
  readonly cards: DeckCardComparison;
  /** "Only in first" and "Only in second" unless the page knows better what the decks are. */
  readonly labels?: ComparisonSectionLabels;
}

/** Lists what two decks share and do not share, section by section. */
export function ComparisonCardSections({
  cards,
  labels,
}: ComparisonCardSectionsProps) {
  const t = useTranslations("deck.comparison");
  const named = labels ?? {
    onlyFirst: t("onlyFirst"),
    onlySecond: t("onlySecond"),
    copyOnlyFirst: t("copyOnlyFirst"),
    copyOnlySecond: t("copyOnlySecond"),
  };
  const [chosen, setChosen] = useState<readonly ComparisonColor[]>([]);
  const shown = useMemo(
    () => filterComparisonByColors(cards, chosen),
    [cards, chosen]
  );
  const sharedCopies = useMemo(
    () => copiesInBothDecks(shown.shared),
    [shown.shared]
  );

  return (
    <div className="space-y-4">
      <ComparisonColorFilter
        chosen={chosen}
        onChange={setChosen}
        hiddenCount={hiddenCardCount(cards, shown)}
      />
      <div className="grid gap-5 md:grid-cols-3">
        <ComparisonList
          title={named.onlyFirst}
          cards={shown.onlyLeft}
          copyAction={
            <ComparisonCopyButton
              label={named.copyOnlyFirst}
              rows={shown.onlyLeft}
            />
          }
        />
        <ComparisonList
          title={named.onlySecond}
          cards={shown.onlyRight}
          copyAction={
            <ComparisonCopyButton
              label={named.copyOnlySecond}
              rows={shown.onlyRight}
            />
          }
        />
        <ComparisonList
          title={t("quantityChanges")}
          cards={shown.quantityChanges}
          showQuantities
        />
        <MovedCards cards={shown.moved} />
        <div className="flex flex-wrap items-center gap-1 text-sm text-[var(--text-secondary)] md:col-span-3">
          <p>{t("shared", { count: shown.shared.length })}</p>
          <ComparisonCopyButton label={t("copyShared")} rows={sharedCopies} />
        </div>
      </div>
    </div>
  );
}

/** Nothing for two lists whose shared cards sit in the same zones, or that name no zone. */
function MovedCards({
  cards,
}: {
  readonly cards: readonly MovedDeckComparisonCard[];
}) {
  const t = useTranslations("deck.comparison");
  if (cards.length === 0) return null;
  return (
    <div className="md:col-span-3">
      <h3 className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
        {t("moved")}
      </h3>
      <ul className="space-y-1 text-sm text-[var(--text-primary)]">
        {cards.map(({ key, name, quantity, from, to }) => (
          <li key={key} className="flex flex-wrap justify-between gap-x-3">
            <span>
              {quantity} {name}
            </span>
            <span className="text-[var(--text-secondary)]">
              {t("movedFromTo", {
                from: t(`zones.${from}`),
                to: t(`zones.${to}`),
              })}
            </span>
          </li>
        ))}
      </ul>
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
      <div className="mb-2 flex min-h-7 flex-wrap items-center justify-between gap-x-3">
        <h3 className="min-w-0 flex-1 text-xs font-medium text-[var(--text-secondary)]">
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
