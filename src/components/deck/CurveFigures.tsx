"use client";
/**
 * The figures above the mana curve's bars: the deck's average beside the title, then its medians
 * and total mana value (I-37 10.3). They stay when the bars give way to the table.
 *
 * @module components/deck/CurveFigures
 */
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { AVERAGE_MANA_VALUE_FORMAT } from "@/lib/deck/average-mana-value";
import { curveMedians, totalManaValue } from "@/lib/deck/curve-breakdown";
import type { DeckCard } from "@/lib/deck/types";
import { CURVE_BUCKETS } from "./ManaCurveBar";

/**
 * The deck's average mana value beside the chart's title, as its caller computed it: the bars
 * count the commanders and cap at 7+, so an average of the bars would disagree with the Stats
 * panel's (I-37). An empty curve has nothing to average and shows a dash.
 */
export function CurveAverage({
  curve,
  value,
}: {
  readonly curve: Readonly<Record<number, number>>;
  readonly value: number;
}) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const hasCopies = CURVE_BUCKETS.some((bucket) => (curve[bucket] ?? 0) > 0);
  const shown = hasCopies
    ? format.number(value, AVERAGE_MANA_VALUE_FORMAT)
    : "—";
  return (
    <span className="text-xs text-[var(--text-secondary)] tabular-nums">
      {t("stats.avgCmcInline", { value: shown })}
    </span>
  );
}

/** The medians, without and with lands, and the total mana value of the deck's cards. */
export function CurveFigures({
  cards,
}: {
  readonly cards: readonly DeckCard[];
}) {
  const t = useTranslations("deck");
  const format = useFormatter();
  const medians = useMemo(() => curveMedians(cards), [cards]);
  const total = useMemo(() => totalManaValue(cards), [cards]);
  // An even count's median is the mean of two values: one decimal at most.
  const shown = (median: number | null) =>
    median === null ? "—" : format.number(median, { maximumFractionDigits: 1 });
  return (
    <div className="-mt-3 mb-4 flex flex-wrap justify-between gap-x-3 text-xs text-[var(--text-secondary)] tabular-nums">
      <span>
        {t("curve.median", {
          value: shown(medians.withoutLands),
          withLands: shown(medians.withLands),
        })}
      </span>
      <span>{t("curve.total", { value: format.number(total) })}</span>
    </div>
  );
}
