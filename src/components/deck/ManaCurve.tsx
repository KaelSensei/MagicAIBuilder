"use client";
/**
 * The mana curve chart of the statistics column.
 *
 * Given the deck's cards, each bar stacks its permanents and spells, and activating a bar lists
 * its cards under the chart (I-37 10.2, 10.3). The builder and the shared deck view both pass
 * them; without cards it draws the plain curve. The card list is read-only. The player can swap
 * the bars for a table of the same figures (I-49 requirement 2.3).
 *
 * @module components/deck/ManaCurve
 */
import { useCallback, useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { StatTip } from "@/components/help/StatTip";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";
import {
  curvePartsByBucket,
  NO_PARTS,
  type CurveParts,
} from "@/lib/deck/curve-breakdown";
import { ChartOrTable } from "./ChartOrTable";
import { CurveBucketCards } from "./CurveBucketCards";
import { CurveAverage, CurveFigures } from "./CurveFigures";
import {
  bucketLabel,
  CURVE_BUCKETS,
  ManaCurveBar,
  PERMANENT_FILL,
  SPELL_FILL,
  type CurveBarSelection,
} from "./ManaCurveBar";

interface ManaCurveProps {
  readonly curve: Readonly<Record<number, number>>;
  /**
   * The deck's average mana value (`averageManaValue`), shown beside the title: the Stats panel's
   * own figure, not an average of the bars. Without it the chart shows no average.
   */
  readonly averageManaValue?: number;
  /**
   * The builder's deck analysis cards (`sharedDeckCurveCards` on the shared deck view); without
   * them the bars are plain and not pressable.
   */
  readonly cards?: readonly DeckCard[];
  /**
   * The element of the chart's title: a heading at the level the page's outline needs (the shared
   * deck view's panels are `h3`), or a plain paragraph, the builder's, by default.
   */
  readonly titleAs?: ManaCurveTitleElement;
  readonly className?: string;
}

/** The elements the chart's title can be. */
export type ManaCurveTitleElement = "p" | "h2" | "h3" | "h4";

// Ghost grid lines at 25%, 50%, 75%, 100% of chart height
const GRID_LINES = [0.25, 0.5, 0.75, 1];

/** Names both parts of a bar in words, beside their fills. */
function CurveLegend() {
  const t = useTranslations("deck");
  const entries = [
    {
      key: "permanents",
      fill: PERMANENT_FILL,
      label: t("curve.permanents"),
    },
    { key: "spells", fill: SPELL_FILL, label: t("curve.spells") },
  ];
  return (
    <ul
      aria-label={t("curve.legend")}
      className="mt-2 flex flex-wrap gap-x-3 text-[0.6875rem] text-[var(--text-secondary)]"
    >
      {entries.map(({ key, fill, label }) => (
        <li key={key} className="flex items-center gap-1">
          <span
            aria-hidden="true"
            className={cn("inline-block h-2.5 w-2.5 rounded-sm", fill)}
          />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** The bars' parts and the open bar; no selection at all without the deck's cards. */
function useCurveSelection(cards: readonly DeckCard[] | undefined) {
  const [openBucket, setOpenBucket] = useState<number | null>(null);
  const parts = useMemo(
    () => (cards ? curvePartsByBucket(cards) : null),
    [cards]
  );
  const onToggle = useCallback(
    (bucket: number) =>
      setOpenBucket((open) => (open === bucket ? null : bucket)),
    []
  );
  const onClose = useCallback(() => setOpenBucket(null), []);
  // A bar a deck edit emptied cannot stay open.
  const shownBucket =
    openBucket !== null && parts?.has(openBucket) ? openBucket : null;
  const selectionOf = (bucket: number): CurveBarSelection | undefined =>
    parts
      ? {
          parts: parts.get(bucket) ?? NO_PARTS,
          pressed: shownBucket === bucket,
          onToggle,
          onClose,
        }
      : undefined;
  return { parts, shownBucket, selectionOf };
}

/** The curve's table, a row per bar: its cards, split into both parts when the chart knows them. */
function useCurveTable(
  curve: Readonly<Record<number, number>>,
  parts: ReadonlyMap<number, CurveParts> | null
) {
  const t = useTranslations("deck");
  const split = parts ? [t("curve.permanents"), t("curve.spells")] : [];
  return {
    columns: [t("chart.manaValue"), ...split, t("chart.cards")],
    rows: CURVE_BUCKETS.map((bucket) => {
      const { permanents, spells } = parts?.get(bucket) ?? NO_PARTS;
      return {
        heading: bucketLabel(bucket),
        figures: [...(parts ? [permanents, spells] : []), curve[bucket] ?? 0],
      };
    }),
  };
}

/**
 * The mana curve chart.
 *
 * @param props.curve - copies per bucket, from `buildManaCurve`
 * @param props.averageManaValue - the deck's average, from `averageManaValue`; none shown without it
 * @param props.cards - the builder's deck analysis cards, for the parts and the card lists
 * @param props.titleAs - the title's element; a paragraph unless the page's outline needs a heading
 */
export function ManaCurve({
  curve,
  averageManaValue,
  cards,
  titleAs: Title = "p",
  className,
}: ManaCurveProps) {
  const t = useTranslations("deck");
  const titleId = useId();
  const { parts, shownBucket, selectionOf } = useCurveSelection(cards);
  const table = useCurveTable(curve, parts);
  const maxCount = Math.max(...CURVE_BUCKETS.map((b) => curve[b] ?? 0), 1);

  return (
    <div
      className={cn(
        "rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4",
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-4">
        <div className="flex items-center gap-0.5">
          <Title
            id={titleId}
            className="text-xs font-medium text-[var(--text-primary)]"
          >
            {t("stats.manaCurve")}
          </Title>
          <StatTip stat="mana-curve" term={t("stats.manaCurve")} />
        </div>
        {averageManaValue !== undefined && (
          <div className="flex items-center gap-0.5">
            <CurveAverage curve={curve} value={averageManaValue} />
            <StatTip stat="average-mana-value" term={t("stats.avgCmc")} />
          </div>
        )}
      </div>
      {cards && <CurveFigures cards={cards} />}

      <ChartOrTable titleId={titleId} {...table}>
        {/* In rem, so the bars and their figures grow with the reader's text (WCAG 1.4.4). */}
        <div className="relative h-35">
          {/* Ghost grid lines */}
          {GRID_LINES.map((frac) => (
            <div
              key={frac}
              className="chart-grid absolute inset-x-0"
              style={{ bottom: `${frac * 100}%` }}
            />
          ))}

          {/* Bars */}
          <div className="absolute inset-0 flex items-end gap-1.5">
            {CURVE_BUCKETS.map((bucket) => (
              <ManaCurveBar
                key={bucket}
                bucket={bucket}
                count={curve[bucket] ?? 0}
                maxCount={maxCount}
                selection={selectionOf(bucket)}
              />
            ))}
          </div>
        </div>

        {/* CMC labels below chart */}
        <div className="flex gap-1.5 mt-1.5">
          {CURVE_BUCKETS.map((bucket) => (
            <div key={bucket} className="flex-1 flex justify-center">
              <span className="text-[0.6875rem] text-[var(--text-secondary)]">
                {bucketLabel(bucket)}
              </span>
            </div>
          ))}
        </div>

        {parts && <CurveLegend />}
        {cards && shownBucket !== null && (
          <CurveBucketCards cards={cards} bucket={shownBucket} />
        )}
      </ChartOrTable>
    </div>
  );
}
