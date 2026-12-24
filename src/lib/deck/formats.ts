/**
 * Format configuration — single source of truth for all format-specific rules.
 *
 * Every layer (types, validation, search, UI) reads from this config
 * instead of hardcoding format assumptions.
 */
import type { DeckSizeBound } from "@/modules/format-rules";

/** Supported MTG deck formats */
export type DeckFormat =
  | "commander"
  | "duel"
  | "brawl"
  | "oathbreaker"
  | "standard"
  | "pioneer"
  | "modern"
  | "legacy"
  | "vintage"
  | "pauper";

/**
 * The life total each player starts the game on, by table size: a two-player game, or a
 * multiplayer game, one that begins with more than two players (CR 800.1).
 *
 * The two differ only in Brawl. CR 903.12f (also 103.4d): "In a two-player Brawl game, each
 * player's starting life total is 25. In a multiplayer Brawl game, each player's starting life
 * total is 30." Commander is 40 at any table (CR 103.4c, 903.7); the base game is 20 (CR 103.4).
 */
export interface StartingLife {
  readonly twoPlayer: number;
  readonly multiplayer: number;
}

/**
 * What Scryfall's `restricted` says of a card in a format (I-42 requirement 2.1). Its card
 * objects document the value and not its meaning
 * (https://scryfall.com/docs/api/cards, read 2026-12-24).
 *
 * - `oneCopy`: one copy at most, main deck and sideboard together, as in Vintage. The formats with
 *   no restricted card today read it the same way.
 * - `notAsCommander`: banned as a commander only; the main deck may hold the card.
 */
export type RestrictedMeaning = "oneCopy" | "notAsCommander";

/** Per-format configuration */
export interface FormatConfig {
  /** Display name (e.g., "Commander", "Standard") */
  readonly label: string;
  /** Scryfall legality key used in `legal:{key}` queries */
  readonly scryfallLegality: string;
  /** What `restricted` under that key means in this format */
  readonly restrictedMeans: RestrictedMeaning;
  /** Required main deck size */
  readonly deckSize: number;
  /**
   * Whether `deckSize` is exact or a minimum. Exact for Commander (CR 903.5a),
   * Brawl (CR 903.12d) and Oathbreaker (https://oathbreakermtg.org/rules/,
   * read 2026-11-19); a minimum with no maximum for the constructed formats
   * (CR 100.2a).
   */
  readonly deckSizeBound: DeckSizeBound;
  /** Maximum sideboard size (0 = no sideboard) */
  readonly sideboardSize: number;
  /** Whether the format uses singleton rule */
  readonly isSingleton: boolean;
  /** Whether the deck has a commander/oathbreaker slot */
  readonly hasCommander: boolean;
  /** Whether bracket scoring (1-4) applies */
  readonly hasBracketScoring: boolean;
  /**
   * Whether 21 combat damage from one commander loses the game (CR 903.10a, 704.6c), which gives
   * the playtest its tally
   */
  readonly hasCommanderDamage: boolean;
  /** Whether color identity restriction applies */
  readonly hasColorIdentity: boolean;
  /** Default max copies per non-basic card */
  readonly maxCopiesPerCard: number;
  /** Recommended land count for deck building hints */
  readonly recommendedLands: readonly [number, number];
  /** Life total each player starts the game on, for each table size */
  readonly startingLife: StartingLife;
  /**
   * Whether the first mulligan is free: it does not count toward the cards put
   * on the bottom (CR 103.5c). True for Brawl and for the formats played
   * multiplayer by default; false for Duel Commander and the constructed formats. The
   * playtest uses it as the default of the player's per-session multiplayer
   * choice (`lib/playtest/free-mulligan.ts`).
   */
  readonly firstMulliganFree: boolean;
  /**
   * Whether format-specific deck statistics (curve, threat density,
   * interaction ratio) apply. False for Commander, which uses bracket scoring.
   */
  readonly hasFormatStats: boolean;
  /** Healthy average mana value band, excluding lands */
  readonly avgCmcTarget: readonly [number, number];
  /** Healthy share of non-land cards that pressure the opponent */
  readonly threatDensityTarget: readonly [number, number];
  /** Healthy share of non-land cards that answer the opponent */
  readonly interactionRatioTarget: readonly [number, number];
}

/** All format configs keyed by DeckFormat */
export const FORMAT_CONFIG: Readonly<Record<DeckFormat, FormatConfig>> = {
  commander: {
    label: "Commander",
    scryfallLegality: "commander",
    restrictedMeans: "oneCopy",
    deckSize: 100,
    deckSizeBound: "exact",
    sideboardSize: 0,
    isSingleton: true,
    hasCommander: true,
    hasBracketScoring: true,
    hasCommanderDamage: true,
    hasColorIdentity: true,
    maxCopiesPerCard: 1,
    recommendedLands: [33, 38],
    startingLife: { twoPlayer: 40, multiplayer: 40 },
    firstMulliganFree: true,
    hasFormatStats: false,
    avgCmcTarget: [2.8, 3.6],
    threatDensityTarget: [0.25, 0.45],
    interactionRatioTarget: [0.15, 0.3],
  },
  /**
   * Duel Commander, by its committee's own rules, version 2025.09.29
   * (https://www.duelcommander.org/rules/duelcommander_comprehensiverules/, read 2026-12-24).
   * Rule 104.1: Commander's rules hold unless that document changes them.
   */
  duel: {
    label: "Duel Commander",
    scryfallLegality: "duel",
    // The 26 cards Scryfall marks are the committee's "Banned as Commander only" list of
    // 2026-11-30, name for name (https://www.duelcommander.org/banlist/ and
    // https://api.scryfall.com/cards/search?q=restricted:duel, both read 2026-12-24).
    restrictedMeans: "notAsCommander",
    // Rule 301.1: "exactly 100 cards". Rule 302.1: no sideboard.
    deckSize: 100,
    deckSizeBound: "exact",
    sideboardSize: 0,
    // Rules 301.2 and 301.3.
    isSingleton: true,
    hasCommander: true,
    // Brackets and Game Changers are Commander's
    // (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
    hasBracketScoring: false,
    // Rule 403.1 takes Commander's 21 commander damage out.
    hasCommanderDamage: false,
    hasColorIdentity: true,
    maxCopiesPerCard: 1,
    recommendedLands: [33, 38],
    // Rule 401.1: "Each player begins with 20 life"; rule 201.1: always two players.
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    // Rule 401.2 names the London mulligan and no free one, and CR 103.5c frees the first
    // mulligan in multiplayer and Brawl games only.
    firstMulliganFree: false,
    // The committee publishes no curve, threat or interaction figure, so none is shown: the bands
    // below are Commander's and stay unread.
    hasFormatStats: false,
    avgCmcTarget: [2.8, 3.6],
    threatDensityTarget: [0.25, 0.45],
    interactionRatioTarget: [0.15, 0.3],
  },
  brawl: {
    label: "Brawl",
    scryfallLegality: "brawl",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "exact",
    sideboardSize: 0,
    isSingleton: true,
    hasCommander: true,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: true,
    maxCopiesPerCard: 1,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 25, multiplayer: 30 },
    firstMulliganFree: true,
    hasFormatStats: true,
    avgCmcTarget: [2.5, 3.4],
    threatDensityTarget: [0.3, 0.5],
    interactionRatioTarget: [0.15, 0.3],
  },
  oathbreaker: {
    label: "Oathbreaker",
    scryfallLegality: "oathbreaker",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "exact",
    sideboardSize: 0,
    isSingleton: true,
    hasCommander: true,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: true,
    maxCopiesPerCard: 1,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: true,
    hasFormatStats: true,
    avgCmcTarget: [2.2, 3.2],
    threatDensityTarget: [0.3, 0.5],
    interactionRatioTarget: [0.15, 0.3],
  },
  standard: {
    label: "Standard",
    scryfallLegality: "standard",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "minimum",
    sideboardSize: 15,
    isSingleton: false,
    hasCommander: false,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: false,
    maxCopiesPerCard: 4,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: false,
    hasFormatStats: true,
    avgCmcTarget: [2, 3.2],
    threatDensityTarget: [0.3, 0.55],
    interactionRatioTarget: [0.15, 0.35],
  },
  pioneer: {
    label: "Pioneer",
    scryfallLegality: "pioneer",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "minimum",
    sideboardSize: 15,
    isSingleton: false,
    hasCommander: false,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: false,
    maxCopiesPerCard: 4,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: false,
    hasFormatStats: true,
    avgCmcTarget: [1.9, 3],
    threatDensityTarget: [0.3, 0.55],
    interactionRatioTarget: [0.15, 0.35],
  },
  modern: {
    label: "Modern",
    scryfallLegality: "modern",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "minimum",
    sideboardSize: 15,
    isSingleton: false,
    hasCommander: false,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: false,
    maxCopiesPerCard: 4,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: false,
    hasFormatStats: true,
    avgCmcTarget: [1.7, 2.8],
    threatDensityTarget: [0.3, 0.55],
    interactionRatioTarget: [0.15, 0.35],
  },
  legacy: {
    label: "Legacy",
    scryfallLegality: "legacy",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "minimum",
    sideboardSize: 15,
    isSingleton: false,
    hasCommander: false,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: false,
    maxCopiesPerCard: 4,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: false,
    hasFormatStats: true,
    avgCmcTarget: [1.4, 2.5],
    threatDensityTarget: [0.25, 0.5],
    interactionRatioTarget: [0.2, 0.4],
  },
  vintage: {
    label: "Vintage",
    scryfallLegality: "vintage",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "minimum",
    sideboardSize: 15,
    isSingleton: false,
    hasCommander: false,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: false,
    maxCopiesPerCard: 4,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: false,
    hasFormatStats: true,
    avgCmcTarget: [1.3, 2.4],
    threatDensityTarget: [0.25, 0.5],
    interactionRatioTarget: [0.2, 0.4],
  },
  pauper: {
    label: "Pauper",
    scryfallLegality: "pauper",
    restrictedMeans: "oneCopy",
    deckSize: 60,
    deckSizeBound: "minimum",
    sideboardSize: 15,
    isSingleton: false,
    hasCommander: false,
    hasBracketScoring: false,
    hasCommanderDamage: false,
    hasColorIdentity: false,
    maxCopiesPerCard: 4,
    recommendedLands: [22, 26],
    startingLife: { twoPlayer: 20, multiplayer: 20 },
    firstMulliganFree: false,
    hasFormatStats: true,
    avgCmcTarget: [1.6, 2.6],
    threatDensityTarget: [0.3, 0.55],
    interactionRatioTarget: [0.15, 0.35],
  },
};

/** All supported formats as a tuple (for Zod validation) */
export const ALL_FORMATS = [
  "commander", "duel", "brawl", "oathbreaker",
  "standard", "pioneer", "modern",
  "legacy", "vintage", "pauper",
] as const;

/** ALL_FORMATS as a set of plain strings, so any string can be looked up. */
const FORMAT_NAMES: ReadonlySet<string> = new Set(ALL_FORMATS);

/**
 * Whether a stored format string names a format this build supports.
 * @param value - Format string from the database or a request
 * @returns True when `value` is one of ALL_FORMATS
 */
export function isDeckFormat(value: string): value is DeckFormat {
  return FORMAT_NAMES.has(value);
}

/** Format options for UI dropdowns */
export const FORMAT_OPTIONS: readonly { readonly value: DeckFormat; readonly label: string }[] =
  ALL_FORMATS.map((f) => ({ value: f, label: FORMAT_CONFIG[f].label }));

/**
 * Get format config with safe fallback to Commander for unknown strings.
 *
 * Only a name in `ALL_FORMATS` reads the table: an inherited object key such
 * as "toString" or "constructor" is an unknown format, not a config.
 * @param format - Format string from DB or user input
 * @returns FormatConfig for the given format, or Commander config as fallback
 */
export function getFormatConfig(format: string): FormatConfig {
  return isDeckFormat(format) ? FORMAT_CONFIG[format] : FORMAT_CONFIG.commander;
}
