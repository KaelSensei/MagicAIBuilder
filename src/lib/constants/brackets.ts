/**
 * The official Commander Brackets (Wizards of the Coast, still in beta).
 *
 * Rules state: Wizards' bracket text of 2026-12-14. No bracket restricts tutors:
 * Wizards relies on the Game Changers list to catch the most efficient ones.
 *
 * Sources:
 * - https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026
 * - docs/product/guides/commander-deckbuilding-by-bracket.md, "The official table"
 *   (still the former table until issue #2128)
 *
 * @module constants/brackets
 */

/**
 * The rules state `BRACKET_DEFINITIONS` encodes, named by the date of
 * Wizards' bracket text it follows (see the header). A dated constant until
 * I-48 gives rules versions their own ids; change it with the table.
 */
export const BRACKET_RULES_VERSION = "wotc-brackets-2026-12-14";

/** Where a rules state comes from: a Wizards text, by its date and address. */
export interface BracketRulesSource {
  /** The publication date of Wizards' text, `YYYY-MM-DD`. */
  readonly date: string;
  readonly url: string;
}

/**
 * The Wizards update that last changed the Game Changers list (59 cards), the
 * date the audit gives the Game Changer count (I-77 3.1, 3.3). Membership is
 * read from Scryfall's `game_changer` flag, which Scryfall applies on the day
 * Wizards publishes; the history, re-verified on 2026-11-08 against Wizards'
 * announcements, is in docs/references/game-changers.md. Change it when
 * Wizards changes the list (roadmap I-48 tracks the announcements).
 */
export const GAME_CHANGERS_LIST_SOURCE: BracketRulesSource = {
  date: "2026-12-14",
  url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026",
};

/**
 * The source of `BRACKET_RULES_VERSION`, which the audit names beside every
 * official floor (I-77 2.1). Change it with the version.
 */
export const BRACKET_RULES_SOURCE: BracketRulesSource = {
  date: "2026-12-14",
  url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026",
};

/** The official bracket levels, from 1 (Exhibition) to 5 (Unlimited). */
export const BRACKET_LEVELS = [1, 2, 3, 4, 5] as const;

/** One official Commander bracket. */
export type BracketLevel = (typeof BRACKET_LEVELS)[number];

/** A deck-building restriction the official table sets per bracket. */
export type BracketRestriction =
  | "gameChangers"
  | "permanentFastMana"
  | "massLandDenial"
  | "extraTurns"
  | "twoCardCombos";

/** Mass land denial: forbidden, or not restricted. */
export type MassLandDenialRule = "none" | "unrestricted";

/** Extra turns: no intent to take more than one, or not restricted. */
export type ExtraTurnRule = "noMultiple" | "unrestricted";

/** Two-card combos: forbidden, or not restricted. */
export type TwoCardComboRule = "none" | "unrestricted";

/**
 * The Game Changers Wizards sorts as Permanent Fast Mana, the only category
 * with a limit of its own (#2126). Source: `BRACKET_RULES_SOURCE`, read on
 * 2026-12-14. A test ties it to `GAME_CHANGER_CATEGORIES`; it is repeated here
 * so the builder's first load does not carry the whole list.
 */
export const PERMANENT_FAST_MANA: readonly string[] = [
  "Ancient Tomb",
  "Chrome Mox",
  "Gaea's Cradle",
  "Gemstone Caverns",
  "Grim Monolith",
  "Lion's Eye Diamond",
  "Mana Vault",
  "Mishra's Workshop",
  "Mox Amber",
  "Mox Diamond",
  "Mox Opal",
  "Serra's Sanctum",
];

/**
 * One row of the official bracket table, as far as the browser reads it. Names
 * are localized under `deck.bracket.name.<level>`; the English names and turn
 * expectations the copilot needs live in `ai/bracket-brief.ts`, off the
 * builder's first load.
 */
export interface BracketDefinition {
  readonly level: BracketLevel;
  readonly color: string;
  /** Most Game Changers a deck may run; `Infinity` when unlimited. */
  readonly maxGameChangers: number;
  /** Most of those that may be Permanent Fast Mana; `Infinity` when unlimited. */
  readonly maxPermanentFastMana: number;
  readonly massLandDenial: MassLandDenialRule;
  readonly extraTurns: ExtraTurnRule;
  readonly twoCardCombos: TwoCardComboRule;
}

/** The official bracket table, keyed by level. */
export const BRACKET_DEFINITIONS: Readonly<
  Record<BracketLevel, BracketDefinition>
> = {
  1: {
    level: 1,
    color: "#22c55e",
    maxGameChangers: 0,
    maxPermanentFastMana: 0,
    massLandDenial: "none",
    extraTurns: "noMultiple",
    twoCardCombos: "none",
  },
  2: {
    level: 2,
    color: "#3b82f6",
    maxGameChangers: 0,
    maxPermanentFastMana: 0,
    massLandDenial: "none",
    extraTurns: "noMultiple",
    twoCardCombos: "none",
  },
  3: {
    level: 3,
    color: "#f59e0b",
    maxGameChangers: 3,
    maxPermanentFastMana: 0,
    massLandDenial: "none",
    extraTurns: "noMultiple",
    twoCardCombos: "none",
  },
  4: {
    level: 4,
    color: "#ef4444",
    maxGameChangers: 6,
    maxPermanentFastMana: 3,
    massLandDenial: "none",
    extraTurns: "unrestricted",
    twoCardCombos: "unrestricted",
  },
  5: {
    level: 5,
    color: "#d946ef",
    maxGameChangers: Infinity,
    maxPermanentFastMana: Infinity,
    massLandDenial: "unrestricted",
    extraTurns: "unrestricted",
    twoCardCombos: "unrestricted",
  },
};

/**
 * Reads a stored or requested bracket number.
 *
 * @param value - a bracket as stored in the database or sent by a client
 * @returns the official bracket, or null when the value is not one
 */
export function parseBracketLevel(
  value: number | null | undefined
): BracketLevel | null {
  return BRACKET_LEVELS.find((level) => level === value) ?? null;
}
