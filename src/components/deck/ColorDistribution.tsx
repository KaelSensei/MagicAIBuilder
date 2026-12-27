"use client";
/**
 * A deck's colours as one stacked bar, then a named bar per colour.
 *
 * Deck building (ui). The caller counts; this only draws, and draws nothing
 * for a deck without colour. No colour is told by its hue alone (WCAG 1.4.1):
 * each segment and each row carries the official mana symbol, and the rows
 * name and count the segments in their order (I-49 requirements 2.2, 2.3).
 * The player can swap the bars for a table of the same counts. A count is of mana symbols, not of
 * cards, so no filter of the deck keeps as many cards and none can be pressed (I-37 10.3).
 *
 * @module deck/ColorDistribution
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ManaSymbol } from "@/components/card/ManaSymbol";
import { StatTip } from "@/components/help/StatTip";
import { cn } from "@/components/ui/utils";
import { CURVE_COLOURS, type CurveColour } from "@/lib/deck/curve-breakdown";
import { ChartOrTable } from "./ChartOrTable";

interface ColorDistributionProps {
  readonly distribution: Readonly<Record<string, number>>;
  /** The title's element, a heading where the page's outline needs one, as `ManaCurve`'s. */
  readonly titleAs?: "p" | "h3";
  readonly className?: string;
}

/** A colour of the deck, its name in the reader's language and its count, never 0. */
interface ColorShare {
  readonly colour: CurveColour;
  readonly name: string;
  /** Its mana symbols: a two-colour hybrid symbol is half of one for each colour. */
  readonly count: number;
}

interface ColorSharesProps {
  readonly shares: readonly ColorShare[];
}

/**
 * How a colour's marks are painted. White melts into the light theme and black
 * into the dark one, so both get the chart outline (3:1, WCAG 1.4.11) as an
 * inner edge in either theme.
 */
function markStyle(colour: CurveColour) {
  return {
    backgroundColor: `var(--chart-mana-${colour.toLowerCase()})`,
    boxShadow:
      colour === "W" || colour === "B"
        ? "inset 0 0 0 1px var(--chart-outline)"
        : undefined,
  };
}

/**
 * The colour bars.
 *
 * @param props.distribution - a count per colour symbol, `W` to `C`
 */
export function ColorDistribution({
  distribution,
  titleAs: Title = "p",
  className,
}: ColorDistributionProps) {
  const t = useTranslations("deck");
  const titleId = useId();
  const shares: readonly ColorShare[] = CURVE_COLOURS.map((colour) => ({
    colour,
    name: t(`stats.color.${colour}`),
    count: distribution[colour] ?? 0,
  })).filter(({ count }) => count > 0);

  if (shares.length === 0) return null;

  return (
    <div
      className={cn(
        "rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4",
        className
      )}
    >
      <div className="mb-3 flex items-center gap-0.5">
        <Title
          id={titleId}
          className="text-xs font-medium text-[var(--text-primary)]"
        >
          {t("stats.colorDistribution")}
        </Title>
        <StatTip
          stat="color-distribution"
          term={t("stats.colorDistribution")}
        />
      </div>

      <ChartOrTable
        titleId={titleId}
        columns={[t("chart.colour"), t("chart.count")]}
        rows={shares.map(({ name, count }) => ({
          heading: name,
          figures: [count],
        }))}
      >
        <ColorSegments shares={shares} />
        <ColorRows shares={shares} />
      </ChartOrTable>
    </div>
  );
}

/** The stacked bar. The rows give the same names and counts, so only they are read out. */
function ColorSegments({ shares }: ColorSharesProps) {
  const t = useTranslations("deck");
  const format = useFormatter();
  return (
    <div
      aria-hidden="true"
      className="mb-3 flex h-6 gap-0.5 overflow-hidden rounded"
    >
      {shares.map(({ colour, name, count }) => (
        <div
          key={colour}
          title={t("curve.colourCount", {
            colour: name,
            count: format.number(count),
          })}
          className="chart-mark @container flex items-center justify-center"
          style={{ flex: count, ...markStyle(colour) }}
        >
          {/* A segment narrower than its symbol leaves it to its row. */}
          <ManaSymbol
            token={{ kind: "color", color: colour }}
            className="hidden @min-[1.125rem]:block"
          />
        </div>
      ))}
    </div>
  );
}

/** A row per colour. Its columns are as wide as their longest text, so enlarged text still fits. */
function ColorRows({ shares }: ColorSharesProps) {
  const format = useFormatter();
  const maxCount = Math.max(...shares.map(({ count }) => count));
  return (
    <div className="grid grid-cols-[auto_auto_1fr_auto] items-center gap-x-2 gap-y-1.5">
      {shares.map(({ colour, name, count }) => (
        <div key={colour} className="contents">
          <span aria-hidden="true">
            <ManaSymbol token={{ kind: "color", color: colour }} />
          </span>
          <span className="text-xs text-[var(--text-secondary)]">{name}</span>
          <div className="bg-[var(--background)] rounded-full h-1.5 overflow-hidden">
            <div
              className="chart-mark h-full rounded-full transition-all duration-500"
              style={{
                width: `${(count / maxCount) * 100}%`,
                ...markStyle(colour),
              }}
            />
          </div>
          <span className="text-xs text-right tabular-nums text-[var(--text-secondary)]">
            {format.number(count)}
          </span>
        </div>
      ))}
    </div>
  );
}
