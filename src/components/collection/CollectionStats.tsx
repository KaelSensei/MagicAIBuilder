"use client";
/**
 * The collection page's three figures: unique cards, total cards, total value.
 *
 * Collection context. They cover every owned row, whatever the page's name
 * filter shows.
 *
 * @module collection/CollectionStats
 */
import { useFormatter, useTranslations } from "next-intl";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { cn } from "@/components/ui/utils";
import type { CollectionCard } from "@/lib/collection/types";

interface CollectionStatsProps {
  /** Every owned row, plain and foil; `price` is per copy, in USD, or null. */
  readonly cards: readonly CollectionCard[];
}

/** Shows what the player owns: rows, copies, and what the copies are worth. */
export function CollectionStats({ cards }: CollectionStatsProps) {
  const t = useTranslations("collection");
  const format = useFormatter();
  const totalCards = cards.reduce((sum, c) => sum + c.quantity, 0);
  const totalValue = cards.reduce(
    (sum, c) => sum + (c.price ?? 0) * c.quantity,
    0
  );

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StatCard
        label={t("stats.uniqueCards")}
        value={cards.length.toString()}
      />
      <StatCard label={t("stats.totalCards")} value={totalCards.toString()} />
      <StatCard
        label={t("stats.totalValue")}
        value={format.number(totalValue, {
          style: "currency",
          currency: "USD",
        })}
        highlight
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  highlight,
}: {
  readonly label: string;
  readonly value: string;
  readonly highlight?: boolean;
}) {
  return (
    <div className={cn(cardSurfaceClassName, "p-4")}>
      <p className="text-xs text-[var(--text-secondary)] mb-1">{label}</p>
      <p
        className={cn(
          "text-2xl font-bold",
          highlight ? "text-[var(--accent-text)]" : "text-[var(--text-primary)]"
        )}
      >
        {value}
      </p>
    </div>
  );
}
