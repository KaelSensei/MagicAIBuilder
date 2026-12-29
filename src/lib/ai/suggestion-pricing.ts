/**
 * The price of each AI suggestion in the printing that adding it gives, and where that price stands
 * against the player's limit per card (I-57 slice 7, requirement 3.4).
 *
 * AI copilot, pure. The suggest route prices a card's usual printing; the player's pin, collection
 * or rule may give another. Not responsible for finding that printing (`suggestion-printings.ts`).
 *
 * @module ai/suggestion-pricing
 */
import type { PrintingSource } from "@/lib/printing/printing-source";
import { budgetStandingOf } from "./card-budget";
import type { SuggestedCard, SuggestionEvidence } from "./suggestion-evidence";
import { judgeSuggestions, type JudgingDeck } from "./suggestion-standing";
import type { CardSuggestion } from "./suggestion-types";

/** The printing adding a card gives: its price, null when it has none, and why it is chosen. */
export interface ChosenPrinting {
  readonly price: number | null;
  readonly source: PrintingSource;
}

/** A suggested card and the price of its usual printing. */
export interface PricedCard extends SuggestedCard {
  readonly price: number | null;
}

/**
 * The cards of an answer whose printing is worth asking for: suggestions and alternatives, each
 * once, in their order. A card the rules refuse is not asked for (I-02 slice 4), nor is a name no
 * card was found for.
 *
 * @param deck - the deck when the answer came; null when there is none
 */
export function cardsToPrice(
  suggestions: readonly CardSuggestion[],
  deck: JudgingDeck | null
): readonly PricedCard[] {
  const byName = new Map<string, PricedCard>();
  for (const { evidence } of judgeSuggestions(
    suggestions,
    deck
  ).addable.values()) {
    if (!evidence?.card) continue;
    byName.set(evidence.card.name, {
      ...evidence.card,
      price: evidence.priceUsd,
    });
  }
  return [...byName.values()];
}

/** What the prices are read from. */
interface Pricing {
  /** The printing of each card, by Scryfall's English name. */
  readonly printings: ReadonlyMap<string, ChosenPrinting>;
  /** The most one card may cost, in US dollars; null for no limit. */
  readonly maxPerCard: number | null;
}

function pricedEvidence(
  evidence: SuggestionEvidence | undefined,
  { printings, maxPerCard }: Pricing
): SuggestionEvidence | undefined {
  const chosen = evidence?.card && printings.get(evidence.card.name);
  if (!evidence || !chosen) return evidence;
  return {
    ...evidence,
    priceUsd: chosen.price,
    pricing: {
      source: chosen.source,
      limit:
        maxPerCard === null
          ? null
          : {
              maxPerCard,
              standing: budgetStandingOf(chosen.price, maxPerCard),
            },
    },
  };
}

/** @returns the suggestions, each found card and alternative at the price of its chosen printing */
export function priceSuggestions(
  suggestions: readonly CardSuggestion[],
  pricing: Pricing
): CardSuggestion[] {
  return suggestions.map((suggestion) => ({
    ...suggestion,
    evidence: pricedEvidence(suggestion.evidence, pricing),
    alternatives: suggestion.alternatives?.map((alternative) => ({
      ...alternative,
      evidence: pricedEvidence(alternative.evidence, pricing),
    })),
  }));
}
