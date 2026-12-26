/**
 * What the methods page quotes from the code: its limits, its settings and the
 * titles of its panels, so that no text types one again and a change of the
 * code changes the page (I-34 requirement 6.1).
 *
 * Site context, pure.
 *
 * @module methods/method-facts
 */
import type { useTranslations } from "next-intl";
import type { SupportedLocale } from "@/i18n/routing";
import { BRACKET_TERM_KEYS } from "@/lib/deck/bracket-assessment";
import {
  HEURISTIC_CEILING,
  HEURISTIC_MINIMUM_CARDS,
} from "@/lib/deck/explain-bracket";
import {
  CHEAP_MAX_MANA_VALUE,
  COMMAND_ZONE_LANDS,
} from "@/lib/deck/mana-base-check";
import { LAND_FORMULA } from "@/lib/deck/mana-base-tables";
import { LAST_LAND_DROP_TURN } from "@/lib/deck/opening-hand-lands";
import {
  CHEAP_RAMP_MAX_MANA_VALUE,
  CLEAR_MARGIN_PCT,
} from "@/lib/playtest/keep-rules";
import { SIMULATED_GAMES } from "@/lib/playtest/opening-simulation/run-openings";
import { LAST_SIMULATED_TURN } from "@/lib/playtest/opening-simulation/simulated-library";
import { MIN_TREND_POINTS } from "@/lib/playtest/summary-view";
import {
  HIGHLY_RATED_MIN_AVG,
  HIGHLY_RATED_MIN_COUNT,
  LOW_RATED_MAX_AVG,
  LOW_RATED_MIN_COUNT,
} from "@/lib/ratings/ratings";

/** The translators the panels are named with, both in the locale asked for. */
export interface PanelWords {
  readonly deck: ReturnType<typeof useTranslations<"deck">>;
  readonly playtest: ReturnType<typeof useTranslations<"playtest">>;
}

/**
 * The fewest and the most hands of one size the keep tables were computed on,
 * per deck: "150,000–250,000" in the guide the tables come from
 * (`docs/product/guides/commander-mulligans-curves-and-play-style.md`).
 */
export const KEEP_MODEL_HANDS = { fewest: 150_000, most: 250_000 } as const;

/**
 * The `{fact}`s a method may quote, worded in one language.
 *
 * @returns the text of each fact, by the name a method gives it
 */
export function methodFacts(
  locale: SupportedLocale,
  { deck, playtest }: PanelWords
) {
  const { format } = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent" });

  return {
    bracketTerms: format(BRACKET_TERM_KEYS.length),
    heuristicCeiling: format(HEURISTIC_CEILING),
    heuristicMinimum: format(HEURISTIC_MINIMUM_CARDS),
    landBase: format(LAND_FORMULA.intercept),
    landPerAverage: format(LAND_FORMULA.perAverageManaValue),
    // The texts write the minus sign themselves.
    landPerCheap: format(Math.abs(LAND_FORMULA.perCheapRampOrDraw)),
    cheapManaValue: format(CHEAP_MAX_MANA_VALUE),
    commandZoneLands: format(COMMAND_ZONE_LANDS),
    lastLandDropTurn: format(LAST_LAND_DROP_TURN),
    simulatedGames: format(SIMULATED_GAMES),
    lastSimulatedTurn: format(LAST_SIMULATED_TURN),
    cheapRamp: format(CHEAP_RAMP_MAX_MANA_VALUE),
    clearMargin: percent.format(CLEAR_MARGIN_PCT / 100),
    keepModelHands: `${format(KEEP_MODEL_HANDS.fewest)}–${format(KEEP_MODEL_HANDS.most)}`,
    trendDays: format(MIN_TREND_POINTS),
    highCount: format(HIGHLY_RATED_MIN_COUNT),
    highAverage: format(HIGHLY_RATED_MIN_AVG),
    lowCount: format(LOW_RATED_MIN_COUNT),
    lowAverage: format(LOW_RATED_MAX_AVG),
    auditPanel: deck("bracketAudit.title"),
    manaBasePanel: deck("manaBaseCheck.title"),
    totalsPanel: deck("scryfallTotals.title"),
    drawOddsPanel: deck("drawOdds.title"),
    turnOnePanel: deck("stats.turnOne"),
    simulationPanel: deck("openingSimulation.title"),
    metaPanel: deck("meta.title"),
    highBadge: deck("ratings.badgeHighlyRated"),
    lowBadge: deck("ratings.badgeLowRated"),
    keepDrill: playtest("keepDrill.open"),
  } as const;
}
