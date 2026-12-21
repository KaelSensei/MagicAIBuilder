/**
 * The player statistics report: one calendar year of a player's statistics or
 * all their decks, the years the page offers, and the names that label each
 * deck link (I-60 slice 2, requirements 2.1 to 2.3 and 3.1).
 *
 * Deck analysis, pure: the shape `GET /api/user/stats` answers and `/stats`
 * renders, and the calendar rules behind it. Years are UTC calendar years.
 * Not responsible for: reading the database (`player-stats-read.ts`) or the
 * counting rules (`player-stats.ts`).
 *
 * @module deck/player-stats-report
 */
import {
  countAllDecksStats,
  countPlayerStats,
  type AllDecksStats,
  type PlayerStats,
  type PlayerStatsDeck,
  type StatsDeckContents,
  type StatsWindow,
} from "./player-stats";

/** A deck of the player, by id and name, so a figure can link to it. */
export interface StatsDeckName {
  readonly id: string;
  readonly name: string;
}

/**
 * A player's statistics, as the page shows them: one year's active decks, or
 * every deck (requirement 3.1). `year` tells the two apart, so a figure that
 * belongs to a year cannot be read from a report that has none.
 */
export type PlayerStatsReport = YearStatsReport | AllDecksStatsReport;

/** The decks active in one calendar year. */
export interface YearStatsReport extends StatsReportBase {
  readonly year: number;
  readonly stats: PlayerStats;
}

/** Every deck the player has, whenever it was made or changed. */
export interface AllDecksStatsReport extends StatsReportBase {
  readonly year: null;
  readonly stats: AllDecksStats;
}

/** What both reports carry. */
interface StatsReportBase {
  /** The years the picker offers, newest first, back to the account's first year */
  readonly years: readonly number[];
  /** Every deck of the player, so each figure links to the decks behind it */
  readonly decks: readonly StatsDeckName[];
  /**
   * Always false: no Commander Spellbook request is made per deck, so each
   * bracket estimate leaves the two-card-combo floor unchecked (I-77 4.3).
   */
  readonly comboFloorChecked: false;
}

/** What one year's report is built from. */
export interface PlayerStatsReportInput {
  readonly year: number;
  readonly years: readonly number[];
  readonly decks: readonly StatsDeckName[];
  readonly rows: readonly PlayerStatsDeck[];
}

/** What the report over every deck is built from. */
export interface AllDecksReportInput {
  readonly years: readonly number[];
  readonly decks: readonly StatsDeckName[];
  /** Every deck the counting knows how to place, without its dates */
  readonly rows: readonly StatsDeckContents[];
}

/** The decks a report can count, as the `scope` query value names them (requirement 3.1). */
const STATS_SCOPES = ["active", "all"] as const;

/** `active`: the decks active in a year. `all`: every deck the player has. */
export type StatsScope = (typeof STATS_SCOPES)[number];

/** A whole year, digits only, as a query string carries it. */
const YEAR_PATTERN = /^\d{4}$/;

/**
 * The years the page offers, newest first.
 *
 * @param accountCreatedAt - when the account was created: its first year
 * @param now - the request time: its year is the current one
 * @returns every year from the current one back to the account's first; the
 *   current year alone when the account's date lies ahead of the clock
 */
export function statsYears(
  accountCreatedAt: Date,
  now: Date
): readonly number[] {
  const current = now.getUTCFullYear();
  const first = Math.min(accountCreatedAt.getUTCFullYear(), current);
  return Array.from(
    { length: current - first + 1 },
    (_, index) => current - index
  );
}

/**
 * Reads the year a request asks for (requirement 2.1).
 *
 * @param requested - the `year` query value, or null when none was sent
 * @param years - the years on offer, newest first, as `statsYears` gives them
 * @returns the year asked for, the newest year when none was asked for, or
 *   null when the value is not one of the years on offer
 */
export function parseStatsYear(
  requested: string | null,
  years: readonly number[]
): number | null {
  if (requested === null) return years[0] ?? null;
  if (!YEAR_PATTERN.test(requested)) return null;
  const year = Number(requested);
  return years.includes(year) ? year : null;
}

/**
 * Reads which decks a request counts (requirement 3.1).
 *
 * @param requested - the `scope` query value, or null when none was sent
 * @returns the scope named, `active` when none was sent, or null for any
 *   other value
 */
export function parseStatsScope(requested: string | null): StatsScope | null {
  if (requested === null) return "active";
  return STATS_SCOPES.find((scope) => scope === requested) ?? null;
}

/**
 * The calendar year counted, in UTC.
 *
 * @param year - the year
 * @returns from 1 January of the year included to 1 January of the next excluded
 */
export function statsWindowOf(year: number): StatsWindow {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

/**
 * Counts one year of a player's statistics.
 *
 * @param input - the year, the years on offer, the player's deck names and
 *   the rows the counting reads
 * @returns the report the page and the route serve
 */
export function buildPlayerStatsReport(
  input: PlayerStatsReportInput
): YearStatsReport {
  return {
    year: input.year,
    years: input.years,
    decks: input.decks,
    stats: countPlayerStats(input.rows, statsWindowOf(input.year)),
    comboFloorChecked: false,
  };
}

/**
 * Counts a player's statistics over every deck they have.
 *
 * @param input - the years on offer, the player's deck names and the rows the
 *   counting reads
 * @returns the report the page and the route serve, with no year
 */
export function buildAllDecksReport(
  input: AllDecksReportInput
): AllDecksStatsReport {
  return {
    year: null,
    years: input.years,
    decks: input.decks,
    stats: countAllDecksStats(input.rows),
    comboFloorChecked: false,
  };
}
