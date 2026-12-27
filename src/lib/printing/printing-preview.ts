/**
 * What the settings page shows of a rule: three cards, and the Scryfall search
 * that checks it (I-57 requirements 1.7 and 7.2).
 *
 * Deck building, pure and safe in the browser. `preview-printings.ts` resolves
 * the cards on the server.
 *
 * @module printing/printing-preview
 */
import type { PrintingExclusion, PrintingRule } from "./printing-rule";
import type { PrintingTreatment } from "./printing-treatments";
import { printingQueries } from "./rule-query";

/**
 * The cards previewed. The first two have ordinary, old, special and promotional
 * printings, so most rules change them. The third exists only in Universes Beyond
 * (checked on Scryfall, 2026-12-27): it shows what a rule does when it leaves out
 * every printing of a card.
 *
 * Fixed names keep the number of answers to ask Scryfall small: eight orders by
 * sixteen sets of exclusions, each kept for a day.
 */
export const PREVIEW_CARD_NAMES = [
  "Sol Ring",
  "Lightning Bolt",
  "Delighted Halfling",
] as const;

/** The printing a rule gives to a card, as the page shows it. */
export interface PreviewedPrinting {
  readonly kind: "chosen";
  readonly name: string;
  readonly imageUri: string;
  readonly setCode: string;
  readonly setName: string;
  readonly collectorNumber: string;
  /** The non-foil price in US dollars, null when Scryfall has none. */
  readonly priceUsd: number | null;
  readonly treatments: readonly PrintingTreatment[];
  /** The exclusions the card could not keep; empty when the rule was followed. */
  readonly brokenExclusions: readonly PrintingExclusion[];
}

/** A card with nothing to show: no paper printing, or no answer from Scryfall. */
export interface UnpreviewedCard {
  readonly kind: "none" | "unavailable";
  readonly name: string;
}

export type PreviewedCard = PreviewedPrinting | UnpreviewedCard;

/** What `POST /api/printings/preview` answers. */
export interface PrintingPreviewAnswer {
  readonly cards: readonly PreviewedCard[];
}

/**
 * The page on scryfall.com that shows the rule's own search on the previewed
 * cards. A card with no printing under the rule is absent from it, and a tie may
 * be broken otherwise there.
 */
export function scryfallRuleUrl(rule: PrintingRule): string {
  const names = PREVIEW_CARD_NAMES.map((name) => `!"${name}"`).join(" or ");
  const [first] = printingQueries(rule);
  const query = new URLSearchParams({ q: `(${names}) ${first?.filter ?? ""}` });
  return `https://scryfall.com/search?${query.toString()}`;
}
