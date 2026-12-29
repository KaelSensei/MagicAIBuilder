"use client";
// Live stats panel with bracket-aware benchmarks
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { StatTip } from "@/components/help/StatTip";
import {
  STATUS_TEXT_CLASS,
  StatusIcon,
  type Status,
} from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { WHOLE_PERCENT_FORMAT } from "@/lib/deck/chance-percent-format";
import { AVERAGE_MANA_VALUE_FORMAT } from "@/lib/deck/average-mana-value";
import type { DeckViewFilter } from "@/lib/deck/deck-view-filter";
import type { BracketLevel, DeckCard } from "@/lib/deck/types";
import type { DeckStats } from "@/lib/deck/analysis-types";
import type { DeckFormat } from "@/lib/deck/formats";
import { getFormatConfig } from "@/lib/deck/formats";
import { formatDeckCount, formatDeckSize } from "@/lib/deck/deck-size";
import {
  deckSizeRule,
  deckSizeStatus,
  type DeckSizeRule,
  type DeckSizeStatus,
} from "@/modules/format-rules";
import type { BenchmarkStatus, FormatStats } from "@/lib/deck/format-stats";
import type { AlignmentStatus, ManaAlignment } from "@/lib/deck/mana-alignment";
import type { ManaBaseCheckInput } from "@/lib/deck/mana-base-check";
import type { TurnOnePlayability } from "@/lib/deck/turn-one";
import { ManaBaseCheckPanelSlot } from "./ManaBaseCheckPanelSlot";
import { ManaCurve } from "./ManaCurve";
import { ColorDistribution } from "./ColorDistribution";
import { FigureTitle } from "@/components/help/FigureTitle";
import { DeckFigure, PRESSABLE_WORDS_CLASS } from "./ShowInDeck";
import { ThemeDetector } from "./ThemeDetector";
import { DeckPriceDisplay } from "./DeckPriceDisplay";
import { TokenLibraryPanel } from "./TokenLibraryPanel";

interface DeckStatsProps {
  readonly stats: DeckStats | null;
  readonly format: DeckFormat;
  /** The deck's size rule (`deckSizeRuleOf`); the format's own size and bound when absent */
  readonly sizeRule?: DeckSizeRule;
  readonly cards?: readonly DeckCard[];
  readonly targetBracket?: BracketLevel;
  /** The deck whose Mana base check is shown (I-58 slice 3); no section when absent */
  readonly manaBaseDeck?: ManaBaseCheckInput["deck"] | null;
  readonly className?: string;
}

// Bracket-specific targets for each stat
const BRACKET_TARGETS: Record<
  BracketLevel,
  { ramp: number; draw: number; removal: number; lands: number }
> = {
  1: { ramp: 8, draw: 7, removal: 5, lands: 37 },
  2: { ramp: 10, draw: 9, removal: 7, lands: 36 },
  3: { ramp: 12, draw: 11, removal: 8, lands: 35 },
  4: { ramp: 14, draw: 12, removal: 10, lands: 33 },
  // cEDH medians (Archidekt, 2026-09-07): 21 ramp, 9 draw, 28 lands. Spot
  // removal is undercounted there, so removal keeps Bracket 4's target.
  // docs/product/guides/commander-deckbuilding-by-bracket.md, "What decks look like"
  5: { ramp: 20, draw: 9, removal: 10, lands: 28 },
};

/** A deck check's verdict; a row of plain fact has none. */
type CheckStatus = Exclude<Status, "info">;

/** The total-cards row's status for each deck size status: a short deck warns, an oversized one errs. */
const CARD_COUNT_STATUS: Readonly<Record<DeckSizeStatus, CheckStatus>> = {
  legal: "ok",
  short: "warn",
  over: "error",
};

function pct(value: number, target: number) {
  return Math.round((value / target) * 100);
}

interface BenchmarkRowProps {
  readonly label: string;
  /** The deck filter that keeps the cards `value` counts. */
  readonly filter: Partial<DeckViewFilter>;
  readonly value: number;
  readonly target: number;
  readonly bracket: BracketLevel;
}

function getRatioStatus(ratio: number): CheckStatus {
  if (ratio >= 90) return "ok";
  if (ratio >= 70) return "warn";
  return "error";
}

/** A check's verdict in words, for a player who does not see its icon; last, after the figure it judges. */
function CheckVerdict({ status }: { readonly status: CheckStatus }) {
  const t = useTranslations("deck.stats.checkStatus");
  return <span className="sr-only"> {t(status)}</span>;
}

function BenchmarkRow({
  label,
  filter,
  value,
  target,
  bracket,
}: BenchmarkRowProps) {
  const tDeck = useTranslations("deck");
  const ratio = pct(value, target);
  const status = getRatioStatus(ratio);

  return (
    <DeckFigure
      count={value}
      filter={filter}
      // Square: the hairline between two rows is the row's own border.
      className="relative flex w-full items-center justify-between rounded-none py-1"
    >
      <span className="flex items-center gap-1.5">
        <StatusIcon status={status} />
        <span
          className={cn(
            "text-xs text-[var(--text-secondary)]",
            PRESSABLE_WORDS_CLASS
          )}
        >
          {label}
        </span>
      </span>{" "}
      <span className={cn("text-xs font-medium", STATUS_TEXT_CLASS[status])}>
        {value}/{target}{" "}
        <span className="text-[var(--text-secondary)] font-normal">
          {tDeck("stats.targetForBracket", { bracket })}
        </span>
        <CheckVerdict status={status} />
      </span>
    </DeckFigure>
  );
}

interface StatRowProps {
  readonly label: string;
  readonly value: string | number;
  /** The row's verdict; a plain fact when absent. */
  readonly status?: CheckStatus;
  /** The info button beside the label. */
  readonly tip?: ReactNode;
}

function StatRow({ label, value, status, tip }: StatRowProps) {
  return (
    // `relative` keeps the hidden verdict, which is absolute, on its row.
    <div className="relative flex items-center justify-between py-1">
      <div className="flex items-center gap-1.5">
        {status && <StatusIcon status={status} />}
        <span className="text-xs text-[var(--text-secondary)]">{label}</span>
        {tip}
      </div>
      <span className="text-xs font-medium text-[var(--text-primary)]">
        {value}
      </span>
      {status && <CheckVerdict status={status} />}
    </div>
  );
}

/** @returns the status matching a benchmark verdict */
function statusFromBenchmark(status: BenchmarkStatus): CheckStatus {
  return status === "on-target" ? "ok" : "warn";
}

/**
 * @returns a writer of a 0–1 share as a whole percentage in the reader's
 * locale: "45%" in English, "45 %" in French.
 */
function useAsPercent(): (ratio: number) => string {
  const format = useFormatter();
  return (ratio) => format.number(ratio, WHOLE_PERCENT_FORMAT);
}

/**
 * Curve, threat and interaction readings for non-Commander formats.
 * Commander gets bracket scoring instead, so `stats.formatStats` is null there.
 */
function FormatStatsPanel({
  formatStats,
  formatLabel,
}: {
  readonly formatStats: FormatStats;
  readonly formatLabel: string;
}) {
  const t = useTranslations("deck");
  const asPercent = useAsPercent();

  return (
    <div className="rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4">
      <h3 className="text-xs text-[var(--text-secondary)] mb-2">
        {t("stats.formatChecks", { format: formatLabel })}
      </h3>
      <div className="divide-y divide-[var(--line)]">
        <StatRow
          label={t("stats.curve")}
          value={`${formatStats.avgCmcTarget[0]}–${formatStats.avgCmcTarget[1]}`}
          status={statusFromBenchmark(formatStats.curveStatus)}
        />
        <StatRow
          label={t("stats.threatDensity")}
          value={`${formatStats.threats} · ${asPercent(formatStats.threatDensity)}`}
          status={statusFromBenchmark(formatStats.threatStatus)}
        />
        <StatRow
          label={t("stats.interaction")}
          value={`${formatStats.interaction} · ${asPercent(formatStats.interactionRatio)}`}
          status={statusFromBenchmark(formatStats.interactionStatus)}
        />
      </div>
      <p className="mt-2 text-[0.6875rem] leading-snug text-[var(--text-secondary)]">
        {t("stats.formatStatsHint")}
      </p>
    </div>
  );
}

/** @returns the status matching an alignment verdict */
function statusFromAlignment(status: AlignmentStatus): CheckStatus {
  return status === "aligned" ? "ok" : "warn";
}

/**
 * Pips the deck asks for against sources its lands produce.
 *
 * Each row reads "sources / recommended", so an under-supported colour shows
 * the shortfall directly rather than leaving the reader to compute it.
 */
function ManaAlignmentPanel({
  alignment,
}: {
  readonly alignment: ManaAlignment;
}) {
  const t = useTranslations("deck");
  const asPercent = useAsPercent();

  return (
    <div className="rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4">
      <h3 className="text-xs text-[var(--text-secondary)] mb-2">
        {t("stats.manaAlignment")}
      </h3>
      <div className="divide-y divide-[var(--line)]">
        {alignment.colors.map((entry) => (
          <StatRow
            key={entry.color}
            label={t(`stats.color.${entry.color}`)}
            value={t("stats.sourcesOfRecommended", {
              sources: entry.sources,
              recommended: entry.recommendedSources,
              pips: asPercent(entry.pipShare),
            })}
            status={statusFromAlignment(entry.status)}
          />
        ))}
        {alignment.colorlessSources > 0 && (
          <StatRow
            label={t("stats.colorlessSources")}
            value={alignment.colorlessSources}
          />
        )}
      </div>
      <p className="mt-2 text-[0.6875rem] leading-snug text-[var(--text-secondary)]">
        {t("stats.manaAlignmentHint")}
      </p>
    </div>
  );
}

/**
 * Odds the opening seven can act on turn one.
 *
 * The headline ignores colour; the rows below require a matching source and so
 * read lower. They are shown together because the difference between them is
 * itself the useful signal — a wide gap means the mana, not the curve, is what
 * stops the deck acting.
 */
/**
 * The mana base section: the Mana base check when the builder passes its deck, which replaces the
 * pip-proportional Mana Alignment advice with Karsten's source targets (I-58 slice 3); otherwise
 * pips asked for against sources produced, when the deck has any.
 */
function ManaBaseSections({
  deck,
  averageManaValue,
  alignment,
}: {
  readonly deck: DeckStatsProps["manaBaseDeck"];
  readonly averageManaValue: number;
  readonly alignment: ManaAlignment | null;
}) {
  return (
    <>
      {deck ? (
        <ManaBaseCheckPanelSlot
          deck={deck}
          averageManaValue={averageManaValue}
        />
      ) : (
        alignment && <ManaAlignmentPanel alignment={alignment} />
      )}
    </>
  );
}

function TurnOnePanel({
  playability,
}: {
  readonly playability: TurnOnePlayability;
}) {
  const t = useTranslations("deck");
  const asPercent = useAsPercent();

  return (
    <div className="rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4">
      <FigureTitle
        className="mb-2"
        stat="turn-one"
        title={t("stats.turnOne")}
      />
      <div className="divide-y divide-[var(--line)]">
        <StatRow
          label={t("stats.turnOneAny")}
          value={asPercent(playability.anyPlay)}
          status={getRatioStatus(playability.anyPlay * 100)}
        />
        {playability.byColor.map((entry) => (
          <StatRow
            key={entry.color}
            label={t("stats.turnOneColor", {
              color: t(`stats.color.${entry.color}`),
            })}
            value={asPercent(entry.probability)}
            status={getRatioStatus(entry.probability * 100)}
          />
        ))}
      </div>
      <p className="mt-2 text-[0.6875rem] leading-snug text-[var(--text-secondary)]">
        {t("stats.turnOneHint", { oneDrops: playability.oneDrops })}
      </p>
    </div>
  );
}

export function DeckStats({
  stats,
  format,
  sizeRule,
  cards = [],
  targetBracket = 3,
  manaBaseDeck,
  className,
}: DeckStatsProps) {
  const t = useTranslations("deck");
  const formatter = useFormatter();

  if (!stats) {
    return (
      <div className={cn("rounded-lg bg-[var(--surface)] p-4", className)}>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("stats.buildToSee")}
        </p>
      </div>
    );
  }

  const config = getFormatConfig(format);
  const targets = BRACKET_TARGETS[targetBracket];

  // Sizes and bracket targets are Commander's; a 60-card deck was being shown
  // "60/100" and "target for B3" before this was gated on the format.
  const deckSize = sizeRule ?? deckSizeRule(formatDeckSize(format), []);
  const cardCountStatus =
    CARD_COUNT_STATUS[deckSizeStatus(stats.totalCards, deckSize)];

  return (
    // `relative` keeps the hidden title, which is absolute, inside the panel's own scroll.
    <div className={cn("relative space-y-3", className)}>
      {/* The mobile tab and the figures say it to the eye. */}
      <h2 className="sr-only">{t("share.statsTitle")}</h2>
      {/* Mana Curve */}
      <ManaCurve
        titleAs="h3"
        curve={stats.manaCurve}
        averageManaValue={stats.avgCmc}
        cards={cards}
      />

      {/* Color Distribution */}
      {Object.keys(stats.colorDistribution).length > 0 && (
        <ColorDistribution
          distribution={stats.colorDistribution}
          titleAs="h3"
        />
      )}

      {/* Archetypes */}
      {(stats.themes ?? []).length > 0 && (
        <ThemeDetector themes={stats.themes} maxThemes={3} />
      )}

      {/* Deck checks with bracket targets */}
      <div className="rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4">
        {config.hasBracketScoring ? (
          <FigureTitle
            className="mb-2"
            stat="deck-checks"
            title={t("stats.deckChecks")}
          />
        ) : (
          // Without a bracket, no count has a target to explain.
          <h3 className="text-xs text-[var(--text-secondary)] mb-2">
            {t("stats.deckChecks")}
          </h3>
        )}
        <div className="divide-y divide-[var(--line)]">
          <StatRow
            label={t("stats.totalCards")}
            value={formatDeckCount(stats.totalCards, deckSize, "/")}
            status={cardCountStatus}
          />
          {config.hasBracketScoring && (
            <>
              <BenchmarkRow
                label={t("stats.lands")}
                filter={{ type: "land" }}
                value={stats.lands}
                target={targets.lands}
                bracket={targetBracket}
              />
              <BenchmarkRow
                label={t("stats.ramp")}
                filter={{ category: "ramp" }}
                value={stats.ramp}
                target={targets.ramp}
                bracket={targetBracket}
              />
              <BenchmarkRow
                label={t("stats.cardDraw")}
                filter={{ category: "draw" }}
                value={stats.draw}
                target={targets.draw}
                bracket={targetBracket}
              />
              <BenchmarkRow
                label={t("stats.removal")}
                filter={{ category: "removal" }}
                value={stats.removal}
                target={targets.removal}
                bracket={targetBracket}
              />
            </>
          )}
          <StatRow
            label={t("stats.avgCmc")}
            value={formatter.number(stats.avgCmc, AVERAGE_MANA_VALUE_FORMAT)}
            status={stats.avgCmc <= 3.5 ? "ok" : "warn"}
          />
          {stats.bannedCards.length > 0 && (
            <StatRow
              label={t("stats.bannedCards")}
              value={stats.bannedCards.length}
              status="error"
              tip={
                <StatTip stat="banned-cards" term={t("stats.bannedCards")} />
              }
            />
          )}
        </div>
      </div>

      {/* Format-specific measures (non-Commander formats) */}
      {stats.formatStats && (
        <FormatStatsPanel
          formatStats={stats.formatStats}
          formatLabel={config.label}
        />
      )}

      <ManaBaseSections
        deck={manaBaseDeck}
        averageManaValue={stats.avgCmc}
        alignment={stats.manaAlignment}
      />

      {/* Turn-one playability — odds the opening hand can act */}
      {stats.turnOnePlayability && (
        <TurnOnePanel playability={stats.turnOnePlayability} />
      )}

      <TokenLibraryPanel cards={cards} />

      {/* Deck price — live total from store via useDeckPrice */}
      <DeckPriceDisplay />

      {/* Budget warning (over-budget cards, only when a budget is set) */}
      {stats.overBudgetCards.length > 0 && (
        <div className="rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4">
          <h3 className="text-xs text-[var(--text-secondary)] mb-2">
            {t("stats.budget")}
          </h3>
          <div className="divide-y divide-[var(--line)]">
            <StatRow
              label={t("stats.overBudget")}
              value={stats.overBudgetCards.length}
              status="warn"
            />
          </div>
        </div>
      )}
    </div>
  );
}
