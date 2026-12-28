/**
 * What the card catalogue says of a wanted item's printing: its picture, its set, the finishes it is
 * sold in and its prices, with the day they were read.
 *
 * Collection context, domain: pure, shared by the use cases and the page. None of it is stored with
 * the item: an item stays on the list when the catalogue has no answer.
 *
 * @module collection/wanted/printing-facts
 */
import {
  CARD_FINISHES,
  type CardFinish,
  type WantedFinish,
} from "./wanted-item";

/** The price of one copy in US dollars, by finish; null where Scryfall has none. */
export type PricesByFinish = Readonly<Record<CardFinish, number | null>>;

export type PrintingFacts =
  | {
      readonly state: "served";
      readonly setName: string;
      readonly imageUri: string;
      readonly finishes: readonly CardFinish[];
      readonly prices: PricesByFinish;
      /** When the prices were read, ISO 8601. */
      readonly pricedAt: string;
    }
  /** Not on Scryfall any more, or on no paper. */
  | { readonly state: "gone" }
  /** No answer: nobody can tell. */
  | { readonly state: "unknown" };

/** A price, and the finish it is for. */
export interface FinishPrice {
  readonly finish: CardFinish;
  readonly usd: number;
}

/**
 * For any finish, the ordinary one goes first and then the next that has a price, as `listedPriceOf`
 * has it.
 *
 * @returns the price of the finish wanted, or null for none: never a zero, nor another finish's price
 */
export function priceOfFinish(
  prices: PricesByFinish,
  wanted: WantedFinish
): FinishPrice | null {
  for (const finish of wanted === "any" ? CARD_FINISHES : [wanted]) {
    const usd = prices[finish];
    if (usd !== null) return { finish, usd };
  }
  return null;
}
