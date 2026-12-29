/**
 * A card a player wants, and what would satisfy them (I-56 requirements 1.2 and 1.3).
 *
 * Collection context, domain: pure, so the browser, the routes and the store share it. The words of
 * each field are stored as they are here. Sealed products are not items yet: every item is a card.
 *
 * @module collection/wanted/wanted-item
 */
import { CARD_CONDITIONS, type CardCondition } from "@/lib/collection/types";

/** Which printings of the card will do, the widest first. */
export const STRICTNESSES = ["anyPrinting", "set", "exact"] as const;
export type Strictness = (typeof STRICTNESSES)[number];

/** The finishes a card is sold in, by Scryfall's names (https://scryfall.com/docs/api/cards, "finishes", read 2026-12-28). */
export const CARD_FINISHES = ["nonfoil", "foil", "etched"] as const;
export type CardFinish = (typeof CARD_FINISHES)[number];

/** The finish wanted. */
export const WANTED_FINISHES = ["any", ...CARD_FINISHES] as const;
export type WantedFinish = (typeof WANTED_FINISHES)[number];

/**
 * The languages Magic is printed in today, by Scryfall's codes (https://scryfall.com/docs/api/languages,
 * read 2026-12-28). The one-off ones, such as Phyrexian, are left out: the exact printing says them.
 */
export const WANTED_LANGUAGES = [
  "any",
  "en",
  "fr",
  "de",
  "it",
  "es",
  "pt",
  "ja",
  "ko",
  "ru",
  "zhs",
  "zht",
] as const;
export type WantedLanguage = (typeof WANTED_LANGUAGES)[number];

/** A damaged card is what "any condition" accepts, so it is no minimum of its own. */
const isMinimum = (
  condition: CardCondition
): condition is Exclude<CardCondition, "DMG"> => condition !== "DMG";

/** The worst condition accepted, `any` for all of them. */
export const MIN_CONDITIONS = [
  "any",
  ...CARD_CONDITIONS.filter(isMinimum),
] as const;
export type MinCondition = (typeof MIN_CONDITIONS)[number];

/** How much the card matters: most wanted, would like, nice to have. */
export const PRIORITIES = ["high", "normal", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

/**
 * Who said an item last: the player, or the acquisition plan it was filled from (requirement 2.2).
 * Only an item of the plan follows the plan; any edit of its fields makes it the player's.
 */
export const WANTED_SOURCES = ["manual", "plan"] as const;
export type WantedSource = (typeof WANTED_SOURCES)[number];

/** Most copies one item asks for. A deck of a card without a copy limit holds fewer. */
export const MAX_WANTED_QUANTITY = 99;

/** What the player says of a card they want. No field takes typed text (requirement 1.5). */
export interface WantedFields {
  readonly quantity: number;
  readonly strictness: Strictness;
  readonly finish: WantedFinish;
  readonly language: WantedLanguage;
  readonly minCondition: MinCondition;
  readonly priority: Priority;
  /** Whether the gift page shows it, while the player's gift link is on (`gifts/`). */
  readonly forGifts: boolean;
  /** Whether trade matching may read it, once it exists. */
  readonly forTrade: boolean;
}

/** An item as it starts, unless the player says otherwise. */
export const WANTED_DEFAULTS: WantedFields = {
  quantity: 1,
  strictness: "anyPrinting",
  finish: "any",
  language: "any",
  minCondition: "any",
  priority: "normal",
  forGifts: true,
  forTrade: false,
};

/**
 * The printing of an item, read from Scryfall and never from a request: the one wanted when it is
 * exact, the one whose set is wanted, or only the one pictured when any will do.
 */
export interface WantedPrinting {
  /** Scryfall's id of the card, the same for all its printings. */
  readonly oracleId: string;
  /** Its whole English name, `Front // Back` for a card with two. */
  readonly cardName: string;
  readonly scryfallId: string;
  readonly setCode: string;
  readonly collectorNumber: string;
}

/** What an item asks for, wherever it came from. */
export type Wish = WantedPrinting & WantedFields;

/** One line of a player's wanted list. */
export interface WantedItem extends WantedPrinting, WantedFields {
  readonly id: string;
  readonly source: WantedSource;
  /** Its place in the owner's order: lower goes first. Never shared by two items, and may be negative. */
  readonly position: number;
}

/** Which versions of the card satisfy an item. */
export type WantedVersion =
  | { readonly kind: "anyPrinting" }
  | { readonly kind: "set"; readonly setCode: string }
  | {
      readonly kind: "exact";
      readonly setCode: string;
      readonly collectorNumber: string;
    };

/**
 * An exact printing is a set and a number, not a Scryfall id: Scryfall gives each language of a
 * printing an id of its own, and the language is a field of the item.
 */
export function versionOf({
  strictness,
  setCode,
  collectorNumber,
}: Pick<
  WantedItem,
  "strictness" | "setCode" | "collectorNumber"
>): WantedVersion {
  switch (strictness) {
    case "anyPrinting":
      return { kind: "anyPrinting" };
    case "set":
      return { kind: "set", setCode };
    case "exact":
      return { kind: "exact", setCode, collectorNumber };
    default: {
      const unhandled: never = strictness;
      return unhandled;
    }
  }
}
