/**
 * The key of one AI analysis, by which an unchanged deck keeps its answer.
 *
 * AI suggestions, pure. Apart from `suggest-payload.ts`, which writes the
 * request: the builder reads the key before it loads that code (I-71 slice 7).
 *
 * @module ai/analysis-key
 */
import type { Deck } from "@/lib/deck/types";
import type { AIAnalysisOptions } from "./suggestion-types";

/** The question asked, with the card it names when it names one. */
function questionKey(question: AIAnalysisOptions["question"]): string {
  if (!question) return "";
  return question.type === "why-card"
    ? `${question.type}:${question.cardName}`
    : question.type;
}

/**
 * Stable key for one analysis, so an unchanged deck is not sent again.
 *
 * @param deck - deck being analysed
 * @param bracket - overall bracket sent with the request
 * @param options - overrides that change the answer
 * @returns a string that changes when the request would
 */
export function hashDeckState(
  deck: Deck,
  bracket: number,
  options: AIAnalysisOptions = {}
): string {
  const { brief } = options;
  const cardNames = deck.cards
    .map((card) => card.name)
    .sort((left, right) => left.localeCompare(right));
  // `join` writes an absent value as an empty one.
  return [
    deck.format,
    deck.commander?.name,
    deck.partner?.name,
    bracket,
    deck.targetBracket,
    deck.budget,
    options.budgetPerCard,
    options.archetypeOverride,
    brief?.theme,
    brief?.playPattern,
    brief?.dislikes,
    questionKey(options.question),
    cardNames.join(","),
  ].join("|");
}
