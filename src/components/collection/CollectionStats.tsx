"use client";
/**
 * The collection page's three figures on one line under its title: unique
 * cards, total cards, total value.
 *
 * Collection context. They cover every owned row, whatever the page's name
 * filter shows.
 *
 * @module collection/CollectionStats
 */
import { useFormatter, useTranslations } from "next-intl";
import type { CollectionCard } from "@/lib/collection/types";
import { groupPrice } from "@/lib/deck/price-breakdown";

interface CollectionStatsProps {
  /** Every owned row, plain and foil; `price` is per copy, in USD, or null. */
  readonly cards: readonly CollectionCard[];
}

/** The total value as the line shows it. */
interface TotalValueText {
  /** The known prices added up, or a dash when no owned copy has a price. */
  readonly shown: string;
  /** How many copies have no price; absent when every copy has one. */
  readonly note?: string;
}

/**
 * Words the total value so that an unknown price never reads as $0.00
 * (I-06, AC-06-05), by the rule the deck list's subtotals follow.
 */
function useTotalValue(cards: readonly CollectionCard[]): TotalValueText {
  const t = useTranslations("collection");
  const format = useFormatter();
  const inUsd = (amount: number) =>
    format.number(amount, { style: "currency", currency: "USD" });
  // The acquisition plan beside these figures says it in the same words.
  const withoutPrice = (count: number) =>
    t("acquisitionPlan.unpriced", { count });

  const worth = groupPrice(cards);
  switch (worth.kind) {
    case "priced":
      return { shown: inUsd(worth.subtotal) };
    case "partial":
      return {
        shown: inUsd(worth.knownSubtotal),
        note: withoutPrice(worth.unpricedCopies),
      };
    case "unpriced":
      return { shown: "—", note: withoutPrice(worth.unpricedCopies) };
  }
  const exhaustiveWorth: never = worth;
  return exhaustiveWorth;
}

/** Shows what the player owns: rows, copies, and what the copies are worth. */
export function CollectionStats({ cards }: CollectionStatsProps) {
  const t = useTranslations("collection");
  const totalCards = cards.reduce((sum, c) => sum + c.quantity, 0);
  const totalValue = useTotalValue(cards);

  return (
    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--text-secondary)] tabular-nums">
      <Figure label={t("stats.uniqueCards")} value={cards.length.toString()} />
      <Figure label={t("stats.totalCards")} value={totalCards.toString()} />
      <Figure
        label={t("stats.totalValue")}
        value={totalValue.shown}
        note={totalValue.note}
      />
    </dl>
  );
}

function Figure({
  label,
  value,
  note,
}: {
  readonly label: string;
  readonly value: string;
  /** What the figure leaves out, shown after it; absent when it is complete. */
  readonly note?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5">
      <dt>{label}</dt>
      <dd className="font-medium text-[var(--text-primary)]">{value}</dd>
      {note && <dd>{note}</dd>}
    </div>
  );
}
