/**
 * The review of a deck under the player's printing rule, as the page shows it (I-57 slice 9,
 * requirements 4.1 and 4.2): the contract of `POST /api/decks/[id]/printings/preview`, which lines
 * start checked, and the deck's total before and after.
 *
 * Deck building, pure and safe in the browser. `printing-review.ts` builds the answer on the server.
 *
 * @module deck/printing-review-answer
 */
import type { PrintingExclusion } from "@/lib/printing/printing-rule";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { PrintingTreatment } from "@/lib/printing/printing-treatments";

/** Which printing it is, in words. */
export interface PrintingDetails {
  readonly setCode: string;
  readonly setName: string;
  readonly collectorNumber: string;
  readonly treatments: readonly PrintingTreatment[];
}

/** One side of a line. */
interface ReviewedPrinting {
  /** Why the row holds it, or would. */
  readonly source: PrintingSource;
  readonly imageUri: string;
  /** One copy, non-foil, in US dollars; null when no price is known. */
  readonly priceUsd: number | null;
}

/** One row the rule would change. */
export interface PrintingReviewLine {
  readonly cardId: string;
  readonly name: string;
  readonly quantity: number;
  /** Whether the deck's total counts it: the commanders and the main deck. */
  readonly isPlayed: boolean;
  /** As the deck stores it; `details` is null when Scryfall did not describe the printing. */
  readonly current: ReviewedPrinting & {
    readonly details: PrintingDetails | null;
  };
  readonly proposed: ReviewedPrinting & {
    readonly scryfallId: string;
    readonly details: PrintingDetails;
    /** The rule's exclusions no printing of the card could keep; empty when the rule was followed. */
    readonly brokenExclusions: readonly PrintingExclusion[];
  };
}

/**
 * Why a card stays as it is though the rule was asked.
 *
 * - `none`: Scryfall has no paper printing of it;
 * - `unavailable`: Scryfall did not answer;
 * - `overLimit`: the deck holds more cards than one review looks at;
 * - `twin`: another row of the same zone holds that printing, or takes it.
 */
export type UndecidedReason = "none" | "unavailable" | "overLimit" | "twin";

/** A card left as it is. */
export interface UndecidedCard {
  readonly name: string;
  readonly why: UndecidedReason;
}

/** What the played cards that keep their printing cost. */
export interface KeptCost {
  readonly usd: number;
  readonly pricedCount: number;
  readonly unpriced: readonly string[];
}

/** What the rule would change in a deck at one version. */
export interface PrintingReview {
  readonly deckVersion: number;
  readonly lines: readonly PrintingReviewLine[];
  /** Rows that hold the rule's printing already. */
  readonly followingCount: number;
  readonly undecided: readonly UndecidedCard[];
  readonly kept: KeptCost;
}

/** Body of the preview: `noRule` when neither the deck nor its owner has one. */
export type PrintingReviewAnswer =
  | { readonly kind: "noRule" }
  | ({
      readonly kind: "ready";
      /** True when the rule is the deck's own, in place of its owner's (I-57 slice 10). */
      readonly isDeckRule: boolean;
    } & PrintingReview);

/** A line the player kept checked, as the page sends it back: ids only. */
export interface PrintingOrderLine {
  readonly cardId: string;
  readonly scryfallId: string;
}

/**
 * Whether a line starts checked (requirement 4.2): not when the player chose the printing, pinned it
 * or owns it. A `legacy` row starts checked, though it may hold a pick made before the reason was
 * recorded: the page says so.
 */
export function startsChecked(source: PrintingSource): boolean {
  switch (source) {
    case "explicit":
    case "pin":
    case "owned":
      return false;
    case "source":
    case "rule":
    case "fallback":
    case "legacy":
      return true;
    default: {
      const unknownSource: never = source;
      return unknownSource;
    }
  }
}

/** A deck's cost, and the cards it leaves out. */
export interface DeckTotal {
  /** In US dollars; null when no card has a price. */
  readonly usd: number | null;
  /** The names of the cards without a price, each once. */
  readonly unpriced: readonly string[];
}

/** One card and how many copies of it are paid for. */
interface PricedCopies {
  readonly name: string;
  readonly quantity: number;
  readonly priceUsd: number | null;
}

/** The total of some cards with the ones that keep their printing. */
function totalWith(kept: KeptCost, cards: readonly PricedCopies[]): DeckTotal {
  let { usd, pricedCount } = kept;
  const unpriced: string[] = [];
  for (const { name, quantity, priceUsd } of cards) {
    if (priceUsd === null) {
      unpriced.push(name);
    } else {
      usd += priceUsd * quantity;
      pricedCount += 1;
    }
  }
  return {
    usd: pricedCount === 0 ? null : Math.round(usd * 100) / 100,
    unpriced: [...new Set([...unpriced, ...kept.unpriced])],
  };
}

/**
 * What the played cards cost before, and after the checked lines change.
 *
 * @param review - the lines, and the cost of the other cards
 * @param checkedIds - the rows still checked
 */
export function deckTotals(
  { lines, kept }: Pick<PrintingReview, "lines" | "kept">,
  checkedIds: ReadonlySet<string>
): { readonly before: DeckTotal; readonly after: DeckTotal } {
  const played = lines.filter(({ isPlayed }) => isPlayed);
  return {
    before: totalWith(
      kept,
      played.map(({ name, quantity, current: { priceUsd } }) => ({
        name,
        quantity,
        priceUsd,
      }))
    ),
    after: totalWith(
      kept,
      played.map(({ cardId, name, quantity, current, proposed }) => ({
        name,
        quantity,
        priceUsd: (checkedIds.has(cardId) ? proposed : current).priceUsd,
      }))
    ),
  };
}
