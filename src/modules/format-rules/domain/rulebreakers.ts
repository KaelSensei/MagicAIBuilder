/**
 * The rulebreaker table: the commanders whose ability changes how their deck
 * is built, and the exceptions each one grants.
 *
 * Format-rules context, domain layer: pure data and functions shared by the
 * server and the browser, which report and never refuse (ADR 0009).
 * Rules (Comprehensive Rules effective 2026-11-06):
 * - CR 903.5e: "Some cards have abilities that modify the rules for deck
 *   construction and apply only if that card is designated as a deck's
 *   commander. These abilities function before the game begins." A
 *   rulebreaker in the 99, or anywhere but the command zone, grants nothing.
 * - CR 113.6n: such an ability "can't affect the format legality of a card";
 *   nothing here reads or changes legality or banned status.
 * Not responsible for: the colours a deck may hold (`color-identity.ts` in
 * `lib/deck` applies these exceptions) or which size a format sets.
 *
 * Each entry is derived from the card's Oracle text, recorded from Scryfall on
 * 2026-11-16 in `fixtures/rulebreaker-cards-v1.ts`; that test file checks
 * every entry against its text. A new rulebreaker card is a new entry and a
 * new table version.
 *
 * @module format-rules/rulebreakers
 */
import { isEveryCreatureType } from "./every-creature-type";

/**
 * The version of {@link RULEBREAKERS}; raise it with every entry added or
 * changed. Version 2 tests Seluma's Angels and Valko's Phyrexians as
 * creature types, which a changeling has (CR 702.73a).
 */
export const RULEBREAKERS_VERSION = 2;

/** Where the table's rules and Oracle texts were read. */
export const RULEBREAKERS_SOURCE = {
  /** Wizards' bulletin that added CR 903.5e and 113.6n */
  bulletin:
    "https://magic.wizards.com/en/news/announcements/mystery-booster-commander-edition-update-bulletin",
  /** The Scryfall query every entry's Oracle text was read from */
  oracleQuery: "https://api.scryfall.com/cards/search?q=o%3Arulebreaker",
  /** The day both were read */
  readOn: "2026-11-16",
} as const;

/**
 * A test on a card's front face (CR 712.8a: outside the game a double-faced
 * card has only its front face's characteristics).
 *
 * - `subtype`: the card has this subtype on its type line, such as "Aura"
 *   (CR 205.3).
 * - `creature-type`: the card has this creature type (CR 205.3m), such as
 *   "Angel": on its type line, or as every creature type through changeling
 *   or the card's own line, such as Mistform Ultimus's, which work outside the
 *   game (CR 702.73a, 604.3, 113.6a).
 * - `card-types`: the card has every one of these card types, such as
 *   artifact and creature (CR 205.2a).
 * - `creature-mana-value-at-least`: a creature card whose mana value is at
 *   least `manaValue` (CR 202.3).
 */
export type RulebreakerCardTest =
  | { readonly kind: "subtype"; readonly subtype: string }
  | { readonly kind: "creature-type"; readonly creatureType: string }
  | { readonly kind: "card-types"; readonly allOf: readonly string[] }
  | {
      readonly kind: "creature-mana-value-at-least";
      readonly manaValue: number;
    };

/**
 * One exception a rulebreaker grants to its deck's construction.
 *
 * - `ignore-identity-for`: a card that passes any of the tests may be of any
 *   colour identity (CR 903.5c lifted for it).
 * - `chosen-colour-for`: a card that passes any of the tests may add one colour
 *   of the player's choice. The deck stores no such choice, so this exception
 *   is recorded but never applied: those cards are reported as before.
 * - `any-land`: any land card, whatever its identity.
 * - `any-basic-land`: any basic land card, whatever its identity.
 * - `no-maximum-deck-size`: the deck has a minimum size but no maximum.
 */
export type RulebreakerException =
  | {
      readonly kind: "ignore-identity-for";
      readonly anyOf: readonly RulebreakerCardTest[];
    }
  | {
      readonly kind: "chosen-colour-for";
      readonly anyOf: readonly RulebreakerCardTest[];
    }
  | { readonly kind: "any-land" }
  | { readonly kind: "any-basic-land" }
  | { readonly kind: "no-maximum-deck-size" };

/** One rulebreaker commander and the exceptions its Oracle text grants. */
export interface Rulebreaker {
  /** Scryfall's Oracle id: the table's key */
  readonly oracleId: string;
  /** The card's Oracle name, exact */
  readonly name: string;
  /** The rule that makes the ability work before the game */
  readonly rule: "CR 903.5e";
  readonly exceptions: readonly RulebreakerException[];
}

const ANY_BASIC_LAND: RulebreakerException = { kind: "any-basic-land" };

/**
 * Every rulebreaker commander, from Mystery Booster Commander Edition (`mbc`,
 * 2026-10-19): Scryfall's `o:rulebreaker` returned these eight on 2026-11-16.
 */
export const RULEBREAKERS: readonly Rulebreaker[] = [
  {
    // "A deck with this commander can have any land cards."
    oracleId: "3f5db55a-8bae-4e97-86bd-f2a2dacf07a4",
    name: "Grizzlegom, Hurloon Hero",
    rule: "CR 903.5e",
    exceptions: [{ kind: "any-land" }],
  },
  {
    // "…can have creature cards with mana value 7 or greater of any color
    // identity and any basic land cards."
    oracleId: "214f4e0a-eba7-4a08-86b2-d490d6ae1048",
    name: "Maular, the Next Evolution",
    rule: "CR 903.5e",
    exceptions: [
      {
        kind: "ignore-identity-for",
        anyOf: [{ kind: "creature-mana-value-at-least", manaValue: 7 }],
      },
      ANY_BASIC_LAND,
    ],
  },
  {
    // "…can have Angel cards of any color identity and any basic land cards."
    oracleId: "dbbf6379-01b4-400d-a277-5887e6be1d0f",
    name: "Seluma, Light of Aysen",
    rule: "CR 903.5e",
    exceptions: [
      {
        kind: "ignore-identity-for",
        anyOf: [{ kind: "creature-type", creatureType: "Angel" }],
      },
      ANY_BASIC_LAND,
    ],
  },
  {
    // "…can have artifact creature and Equipment cards of any color identity
    // and any basic land cards."
    oracleId: "b8354ac6-5285-43dd-9ba5-93064def2e96",
    name: "The Everforger",
    rule: "CR 903.5e",
    exceptions: [
      {
        kind: "ignore-identity-for",
        anyOf: [
          { kind: "card-types", allOf: ["Artifact", "Creature"] },
          { kind: "subtype", subtype: "Equipment" },
        ],
      },
      ANY_BASIC_LAND,
    ],
  },
  {
    // "…can have Aura cards of any color identity and any basic land cards."
    oracleId: "c7ea2ce7-f684-44a2-94b2-d4aa7353f6fc",
    name: "The Unluckiest Planeswalker",
    rule: "CR 903.5e",
    exceptions: [
      {
        kind: "ignore-identity-for",
        anyOf: [{ kind: "subtype", subtype: "Aura" }],
      },
      ANY_BASIC_LAND,
    ],
  },
  {
    // "…the color identity of instant and sorcery cards in your deck can
    // include one color of your choice not in your commander's color identity,
    // and your deck can have any basic land cards."
    oracleId: "56d71eda-4037-45fb-9e98-1725147af6fc",
    name: "Tolabow, Loch Rascal",
    rule: "CR 903.5e",
    exceptions: [
      {
        kind: "chosen-colour-for",
        anyOf: [
          { kind: "card-types", allOf: ["Instant"] },
          { kind: "card-types", allOf: ["Sorcery"] },
        ],
      },
      ANY_BASIC_LAND,
    ],
  },
  {
    // "…can have Phyrexian cards of any color identity and any basic land cards."
    oracleId: "8023d419-8fd2-4b92-b6ea-f25fd67e6410",
    name: "Valko Indorian",
    rule: "CR 903.5e",
    exceptions: [
      {
        kind: "ignore-identity-for",
        anyOf: [{ kind: "creature-type", creatureType: "Phyrexian" }],
      },
      ANY_BASIC_LAND,
    ],
  },
  {
    // "A deck with this commander has no maximum deck size."
    oracleId: "73ba7ed0-0f08-4ba4-9f51-42c48f1b62ea",
    name: "Whtz, the Bibliophile",
    rule: "CR 903.5e",
    exceptions: [{ kind: "no-maximum-deck-size" }],
  },
];

const RULEBREAKERS_BY_ORACLE_ID: ReadonlyMap<string, Rulebreaker> = new Map(
  RULEBREAKERS.map((entry) => [entry.oracleId, entry])
);

const RULEBREAKERS_BY_NAME: ReadonlyMap<string, Rulebreaker> = new Map(
  RULEBREAKERS.map((entry) => [entry.name, entry])
);

/**
 * A card in a deck's command zone. A stored deck card has no Oracle id yet, so
 * it gives `null` and is found by its exact Oracle name instead.
 */
export interface CommandZoneCard {
  readonly oracleId: string | null;
  readonly name: string;
}

/** The characteristics of a card the exceptions test, read from its front face. */
export interface ConstructionCard {
  /** The type line; a double-faced card's "front // back" is read up to "//" */
  readonly typeLine: string;
  readonly manaValue: number;
  /**
   * The front face's Oracle text, `""` when the card has none: its changeling
   * gives every creature type (CR 702.73a)
   */
  readonly oracleText: string;
}

/**
 * The table's entry for a command-zone card, or null when it is no
 * rulebreaker: by Oracle id when the card has one, else by its exact name.
 */
function rulebreakerFor(card: CommandZoneCard): Rulebreaker | null {
  if (card.oracleId !== null) {
    return RULEBREAKERS_BY_ORACLE_ID.get(card.oracleId) ?? null;
  }
  return RULEBREAKERS_BY_NAME.get(card.name) ?? null;
}

/**
 * Every exception the deck's commanders grant (CR 903.5e). Only the command
 * zone counts: a rulebreaker in the 99 grants nothing.
 *
 * @param commandZone - The commander and, with a partner ability, the second
 *   commander; never the companion or a card of the 99
 * @returns The exceptions, empty when no commander is a rulebreaker
 */
export function deckConstructionExceptions(
  commandZone: readonly CommandZoneCard[]
): readonly RulebreakerException[] {
  return commandZone.flatMap((card) => rulebreakerFor(card)?.exceptions ?? []);
}

/**
 * A front face's type words: card types and supertypes, then subtypes
 * (CR 205.1a), and whether a characteristic-defining ability, changeling or
 * the card's own line, makes it every creature type (CR 604.3, 702.73a).
 */
interface TypeWords {
  readonly types: ReadonlySet<string>;
  readonly subtypes: ReadonlySet<string>;
  readonly everyCreatureType: boolean;
}

function wordsOf(part: string): ReadonlySet<string> {
  return new Set(part.split(/\s+/).filter((word) => word.length > 0));
}

/** The front face's type words, split at the long dash (CR 205.1a, 712.8a). */
function frontTypeWordsOf(card: ConstructionCard): TypeWords {
  const [front = ""] = card.typeLine.split("//");
  const [left = "", right = ""] = front.split("—");
  return {
    types: wordsOf(left),
    subtypes: wordsOf(right),
    everyCreatureType: isEveryCreatureType(card.oracleText),
  };
}

function passes(
  test: RulebreakerCardTest,
  words: TypeWords,
  manaValue: number
): boolean {
  switch (test.kind) {
    case "subtype":
      return words.subtypes.has(test.subtype);
    case "creature-type":
      return words.everyCreatureType || words.subtypes.has(test.creatureType);
    case "card-types":
      return test.allOf.every((type) => words.types.has(type));
    case "creature-mana-value-at-least":
      return words.types.has("Creature") && manaValue >= test.manaValue;
    default: {
      const unreachable: never = test;
      return unreachable;
    }
  }
}

/** The exceptions that can admit a card whatever its colour identity. */
export type AdmittingExceptionKind = Extract<
  RulebreakerException["kind"],
  "ignore-identity-for" | "any-land" | "any-basic-land"
>;

/** The exception's kind when it admits the card, else null. */
function admits(
  exception: RulebreakerException,
  words: TypeWords,
  manaValue: number
): AdmittingExceptionKind | null {
  switch (exception.kind) {
    case "ignore-identity-for":
      return exception.anyOf.some((test) => passes(test, words, manaValue))
        ? exception.kind
        : null;
    case "any-land":
      return words.types.has("Land") ? exception.kind : null;
    case "any-basic-land":
      return words.types.has("Basic") && words.types.has("Land")
        ? exception.kind
        : null;
    // Tolabow: the deck stores no chosen colour, so its instants and sorceries
    // are reported as before (follow-up: a deck field and an owner decision).
    case "chosen-colour-for":
    case "no-maximum-deck-size":
      return null;
    default: {
      const unreachable: never = exception;
      return unreachable;
    }
  }
}

/**
 * Whether one of `exceptions` lets `card` into the deck whatever its colour
 * identity (CR 903.5e). Legality and banned status are not read (CR 113.6n).
 *
 * @param card - The card's front-face type line and mana value
 * @param exceptions - From {@link deckConstructionExceptions}
 * @returns True when an exception admits the card regardless of identity
 */
export function isIdentityExempt(
  card: ConstructionCard,
  exceptions: readonly RulebreakerException[]
): boolean {
  if (exceptions.length === 0) return false;
  const words = frontTypeWordsOf(card);
  return exceptions.some(
    (exception) => admits(exception, words, card.manaValue) !== null
  );
}

/** The commander whose exception admits a card, and which exception it is. */
export interface RulebreakerAdmission {
  /** The rulebreaker's exact Oracle name, as the table holds it */
  readonly rulebreaker: string;
  readonly exception: AdmittingExceptionKind;
}

/**
 * Which command-zone rulebreaker admits `card` whatever its colour identity,
 * and through which exception (CR 903.5e): the first in command-zone order,
 * then in the order of the card's Oracle text. It answers the same question
 * as {@link isIdentityExempt}, with the reason; it does not check whether the
 * card's identity needed the exception, and never reads legality (CR 113.6n).
 *
 * @param commandZone - The commander and the partner; a card of the 99 grants nothing
 * @param card - The card's front-face type line and mana value
 * @returns The admission, or undefined when no exception admits the card
 */
export function rulebreakerAdmission(
  commandZone: readonly CommandZoneCard[],
  card: ConstructionCard
): RulebreakerAdmission | undefined {
  const words = frontTypeWordsOf(card);
  for (const zoneCard of commandZone) {
    const entry = rulebreakerFor(zoneCard);
    if (entry === null) continue;
    for (const exception of entry.exceptions) {
      const kind = admits(exception, words, card.manaValue);
      if (kind !== null) return { rulebreaker: entry.name, exception: kind };
    }
  }
  return undefined;
}

/**
 * Whether `exceptions` lift the deck's maximum size (CR 903.5e; Whtz, the
 * Bibliophile). The minimum stays the format's.
 *
 * @param exceptions - From {@link deckConstructionExceptions}
 * @returns True when the deck has no maximum size
 */
export function liftsMaximumDeckSize(
  exceptions: readonly RulebreakerException[]
): boolean {
  return exceptions.some(({ kind }) => kind === "no-maximum-deck-size");
}
