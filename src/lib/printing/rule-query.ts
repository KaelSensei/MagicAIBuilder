/**
 * A printing rule as Scryfall searches (I-57 requirements 1.1 to 1.5 and 2.3).
 *
 * Deck building, pure. It writes the filters only: `resolve-printings.ts` puts
 * the card names in front, sends the searches and caches the answers.
 *
 * Every keyword is on https://scryfall.com/docs/syntax, read 2026-12-27;
 * `testing/scryfall-syntax.ts` keeps the passages, and a test checks each
 * keyword against them.
 *
 * @module printing/rule-query
 */

import type {
  PreferredFrame,
  PrintingExclusion,
  PrintingOrder,
  PrintingRule,
} from "./printing-rule";
import type { PrintingSource } from "./printing-source";
import { SECRET_LAIR_SET_CODES, THE_LIST_SET_CODES } from "./set-code-lists";

/** One search, and the reason a printing it answers is recorded with. */
export interface PrintingQuery {
  /** Scryfall search terms, without the card's name. */
  readonly filter: string;
  readonly source: Extract<PrintingSource, "rule" | "fallback">;
}

/** How Scryfall picks one printing of each card, and the frame it must have if `prefer:` has no word for it. */
interface OrderTerms {
  readonly prefer: string;
  readonly frame?: string;
}

const NEWEST = "prefer:newest";

/**
 * A frame is a filter, then the newest printing that has it. `prefer:default`
 * would name the ordinary frame in one search, but does not always give the
 * newest: Lotus Petal in `tmp` (1997), not in `plst` (checked 2026-12-27).
 */
function frameTerms(frame: PreferredFrame): OrderTerms {
  switch (frame) {
    case "default":
      return { prefer: NEWEST, frame: "is:default" };
    case "classic":
      return { prefer: NEWEST, frame: "is:old" };
    case "borderless":
      return { prefer: NEWEST, frame: "border:borderless" };
    case "fullArt":
      return { prefer: NEWEST, frame: "is:full" };
    default: {
      const unknownFrame: never = frame;
      return unknownFrame;
    }
  }
}

function orderTerms(order: PrintingOrder): OrderTerms {
  switch (order.kind) {
    case "newest":
      return { prefer: NEWEST };
    case "oldest":
      return { prefer: "prefer:oldest" };
    case "cheapest":
      return { prefer: "prefer:usd-low" };
    case "bling":
      return { prefer: "prefer:atypical" };
    case "frame":
      return frameTerms(order.frame);
    default: {
      const unknownOrder: never = order;
      return unknownOrder;
    }
  }
}

const withoutSets = (codes: readonly string[]) =>
  codes.map((code) => `-set:${code}`);

/** The terms of each exclusion, in the order a filter writes them. */
const EXCLUSION_TERMS: ReadonlyMap<PrintingExclusion, readonly string[]> =
  new Map([
    ["universesBeyond", ["not:universesbeyond"]],
    ["secretLair", withoutSets(SECRET_LAIR_SET_CODES)],
    ["theList", withoutSets(THE_LIST_SET_CODES)],
    ["promo", ["not:promo"]],
  ]);

/**
 * Scryfall hides "memorabilia" sets (art cards, gold-bordered decks), until a
 * search names a set, even to exclude it: `!"Command Tower" -set:plst` then
 * answers an art card (checked 2026-12-27). This term hides them again.
 */
const NO_MEMORABILIA = "-st:memorabilia";

function exclusionTerms({ exclusions }: PrintingRule): readonly string[] {
  const terms = [...EXCLUSION_TERMS].flatMap(([exclusion, group]) =>
    exclusions.has(exclusion) ? group : []
  );
  return terms.some((term) => term.startsWith("-set:"))
    ? [...terms, NO_MEMORABILIA]
    : terms;
}

/**
 * Compiles a rule into the searches that resolve it, to try in order: a card
 * takes the printing of the first search that answers one for it, with that
 * search's reason.
 *
 * A frame takes two searches, with the frame and without it. A rule with
 * exclusions ends with the same searches without them, whose answers are the
 * fallback (requirement 2.3). `ownedFirst` is not Scryfall's to answer:
 * `choosePrinting` applies it. Scryfall breaks a tie its own way, not by set code
 * and collector number (requirement 2.5): on 2026-12-27 it gave Sol Ring in
 * `frc`, where `fdc` came out the same day. `resolve-printings.ts` reads the tied
 * printings.
 *
 * @param rule - the player's rule, or the product's default
 * @returns one to four searches, never none
 */
export function printingQueries(rule: PrintingRule): readonly PrintingQuery[] {
  const { prefer, frame } = orderTerms(rule.order);
  const excluded = exclusionTerms(rule);
  const searches = (
    source: PrintingQuery["source"],
    exclusions: readonly string[]
  ): readonly PrintingQuery[] =>
    (frame === undefined ? [[]] : [[frame], []]).map((frameFilter) => ({
      // Requirement 1.2: a paper deck never gets a digital-only printing.
      filter: ["game:paper", ...frameFilter, ...exclusions, prefer].join(" "),
      source,
    }));

  return excluded.length === 0
    ? searches("rule", [])
    : [...searches("rule", excluded), ...searches("fallback", [])];
}
