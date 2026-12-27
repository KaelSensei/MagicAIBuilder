/**
 * Which printing of a card enters a deck, and why (I-57 requirements 1 and 2).
 *
 * Deck building, pure and deterministic: the same rule, printings and prices
 * give the same printing (requirement 2.5). It reads what it is given; finding a
 * card's printings, the player's pins and collection is the caller's work.
 * Nothing calls it yet: slice 5 routes the entry points through it.
 *
 * @module printing/choose-printing
 */

import { priceUsdOf } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type {
  PreferredFrame,
  PrintingExclusion,
  PrintingOrder,
  PrintingRule,
} from "./printing-rule";
import type { PrintingSource } from "./printing-source";
import { SECRET_LAIR_SET_CODES, THE_LIST_SET_CODES } from "./set-code-lists";

/** The facts of a printing the choice reads. All but the id may be absent, on a card cached earlier. */
export type PrintingFacts = Pick<
  ScryfallCard,
  | "id"
  | "set"
  | "collector_number"
  | "released_at"
  | "lang"
  | "games"
  | "digital"
  | "prices"
  | "frame"
  | "frame_effects"
  | "border_color"
  | "full_art"
  | "promo"
  | "promo_types"
>;

/** What is known of one card when it enters a deck. */
export interface PrintingCandidates<Printing extends PrintingFacts> {
  /** The printing the player chose in this action. */
  readonly explicit?: Printing;
  /** The printing the source names: a decklist, a precon, a package. */
  readonly named?: Printing;
  /** The player's pin for this card. */
  readonly pinned?: Printing;
  /** The printings of this card the player owns. */
  readonly owned: readonly Printing[];
  /** Every printing of this card Scryfall's search answers, in any order. */
  readonly printings: readonly Printing[];
}

/**
 * The printing chosen, with the reason to store on the row and show.
 *
 * - `fallback` says which of the rule's exclusions the printing breaks: no
 *   printing kept them all (requirement 2.3).
 * - `none`: nobody named a printing and the card has none on paper.
 */
export type PrintingDecision<Printing extends PrintingFacts> =
  | {
      readonly kind: "chosen";
      readonly source: Exclude<PrintingSource, "fallback" | "legacy">;
      readonly printing: Printing;
    }
  | {
      readonly kind: "chosen";
      readonly source: "fallback";
      readonly printing: Printing;
      readonly brokenExclusions: readonly PrintingExclusion[];
    }
  | { readonly kind: "none" };

/** Negative when `a` goes before `b`, as `Array.sort` reads it. */
type Comparator = (a: PrintingFacts, b: PrintingFacts) => number;

const SECRET_LAIR: ReadonlySet<string> = new Set(SECRET_LAIR_SET_CODES);
const THE_LIST: ReadonlySet<string> = new Set(THE_LIST_SET_CODES);

/**
 * The frame effects of an alternative treatment. The other effects mark what
 * the card is (`legendary`, `sunmoondfc`, `enchantment`…), not a treatment
 * (https://scryfall.com/docs/api/frames, read 2026-12-27).
 */
const ATYPICAL_FRAME_EFFECTS: ReadonlySet<string> = new Set([
  "showcase",
  "extendedart",
  "inverted",
]);

/** Collector numbers hold letters and signs ("12a", "7★"); a fixed locale keeps the order the same everywhere. */
const COLLECTOR_NUMBERS = new Intl.Collator("en", { numeric: true });

/**
 * Whether a printing has a treatment other than the ordinary frame: borderless,
 * full art, showcase, extended art, the "future" frame or another booster-fun
 * one. Narrower than Scryfall's `is:atypical`, which no card field carries: it
 * also takes in some stamped promos and foil-only printings. Every printing in
 * the "future" frame is `is:atypical` (250 of 250 on 2026-12-27).
 */
function isAtypical(printing: PrintingFacts): boolean {
  return (
    printing.border_color === "borderless" ||
    printing.full_art === true ||
    printing.frame === "future" ||
    (printing.frame_effects ?? []).some((effect) =>
      ATYPICAL_FRAME_EFFECTS.has(effect)
    ) ||
    (printing.promo_types ?? []).includes("boosterfun")
  );
}

function hasFrame(printing: PrintingFacts, frame: PreferredFrame): boolean {
  switch (frame) {
    case "default":
      return !isAtypical(printing);
    case "classic":
      return printing.frame === "1993" || printing.frame === "1997";
    case "borderless":
      return printing.border_color === "borderless";
    case "fullArt":
      return printing.full_art === true;
    default: {
      const unknownFrame: never = frame;
      return unknownFrame;
    }
  }
}

/** Orders two values, an absent one always last, whatever the direction. */
function compareKnown<Value extends string | number>(
  a: Value | null | undefined,
  b: Value | null | undefined,
  direction: 1 | -1
): number {
  const isKnownA = a !== null && a !== undefined;
  const isKnownB = b !== null && b !== undefined;
  if (!isKnownA || !isKnownB) return Number(isKnownB) - Number(isKnownA);
  if (a === b) return 0;
  return a < b ? -direction : direction;
}

/** Puts the printings that pass a test first. */
const firstIf =
  (test: (printing: PrintingFacts) => boolean): Comparator =>
  (a, b) =>
    Number(test(b)) - Number(test(a));

const newestFirst: Comparator = (a, b) =>
  compareKnown(a.released_at, b.released_at, -1);

/**
 * Breaks a tie: the newest release, then the set code, then the collector
 * number (requirement 2.5). Two languages of one card share all three: English
 * goes first, then the id decides, so that no two printings are ever equal.
 */
const TIE_BREAKS: readonly Comparator[] = [
  newestFirst,
  (a, b) => compareKnown(a.set, b.set, 1),
  (a, b) =>
    COLLECTOR_NUMBERS.compare(
      a.collector_number ?? "",
      b.collector_number ?? ""
    ),
  firstIf(({ lang }) => lang === undefined || lang === "en"),
  (a, b) => compareKnown(a.id, b.id, 1),
];

function comparatorOf(order: PrintingOrder): Comparator {
  switch (order.kind) {
    case "newest":
      return newestFirst;
    case "oldest":
      return (a, b) => compareKnown(a.released_at, b.released_at, 1);
    case "cheapest":
      return (a, b) => compareKnown(priceUsdOf(a), priceUsdOf(b), 1);
    case "bling":
      return firstIf(isAtypical);
    case "frame":
      return firstIf((printing) => hasFrame(printing, order.frame));
    default: {
      const unknownOrder: never = order;
      return unknownOrder;
    }
  }
}

/** Whether a printing belongs to a group a rule can leave out. */
export function isExcludedBy(
  printing: PrintingFacts,
  exclusion: PrintingExclusion
): boolean {
  switch (exclusion) {
    case "universesBeyond":
      return (printing.promo_types ?? []).includes("universesbeyond");
    case "secretLair":
      return SECRET_LAIR.has(printing.set ?? "");
    case "theList":
      return THE_LIST.has(printing.set ?? "");
    case "promo":
      return printing.promo === true;
    default: {
      const unknownExclusion: never = exclusion;
      return unknownExclusion;
    }
  }
}

/** Whether a printing exists only in a video game, which a paper deck never gets by rule (requirement 1.2). */
function isDigitalOnly({ digital, games }: PrintingFacts): boolean {
  return digital === true || (games !== undefined && !games.includes("paper"));
}

/** The paper printing that goes first in the rule's order, or null when there is none. */
function firstOnPaper<Printing extends PrintingFacts>(
  printings: readonly Printing[],
  goesBefore: (a: Printing, b: Printing) => boolean
): Printing | null {
  let first: Printing | null = null;
  for (const printing of printings) {
    if (isDigitalOnly(printing)) continue;
    if (first === null || goesBefore(printing, first)) first = printing;
  }
  return first;
}

/**
 * Chooses the printing a card enters a deck in. First match wins (requirement
 * 2.1): the player's choice, the printing the source names, the pin, an owned
 * printing when the rule asks for it, the rule's result, then the fallback,
 * which keeps the rule's order and ignores its exclusions (requirement 2.3).
 *
 * The three first are kept as named, a digital-only printing included: somebody
 * asked for that one. The exclusions do not apply to an owned printing either,
 * which comes before the rule.
 *
 * A printing without a price goes after every priced one under `cheapest`, and
 * one without a release date after every dated one: it is chosen only when the
 * card has no other. The price is the non-foil one, so a foil-only printing has
 * none.
 *
 * @param candidates - the printings known for one card
 * @param rule - the player's rule, or the product's default
 * @returns the printing and its reason, or `none`
 */
export function choosePrinting<Printing extends PrintingFacts>(
  candidates: PrintingCandidates<Printing>,
  rule: PrintingRule
): PrintingDecision<Printing> {
  const { explicit, named, pinned, owned, printings } = candidates;
  if (explicit)
    return { kind: "chosen", source: "explicit", printing: explicit };
  if (named) return { kind: "chosen", source: "source", printing: named };
  if (pinned) return { kind: "chosen", source: "pin", printing: pinned };

  const comparators = [comparatorOf(rule.order), ...TIE_BREAKS];
  const inOrder: Comparator = (a, b) => {
    for (const compare of comparators) {
      const order = compare(a, b);
      if (order !== 0) return order;
    }
    return 0;
  };

  const ownedFirst = rule.ownedFirst
    ? firstOnPaper(owned, (a, b) => inOrder(a, b) < 0)
    : null;
  if (ownedFirst) {
    return { kind: "chosen", source: "owned", printing: ownedFirst };
  }

  const brokenBy = (printing: Printing) =>
    [...rule.exclusions].filter((exclusion) =>
      isExcludedBy(printing, exclusion)
    );
  const isKept = (printing: Printing) => brokenBy(printing).length === 0;
  // A printing outside the exclusions goes before any other, so one pass finds
  // the rule's result, or the fallback when no printing is outside them.
  const first = firstOnPaper(printings, (a, b) => {
    const order = Number(isKept(b)) - Number(isKept(a));
    return (order || inOrder(a, b)) < 0;
  });
  if (first === null) return { kind: "none" };

  const brokenExclusions = brokenBy(first);
  return brokenExclusions.length === 0
    ? { kind: "chosen", source: "rule", printing: first }
    : { kind: "chosen", source: "fallback", printing: first, brokenExclusions };
}
