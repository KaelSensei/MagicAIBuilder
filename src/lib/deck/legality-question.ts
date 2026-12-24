/**
 * What the builder asks the server when it asks whether a deck is legal (I-42 slice 2, requirement
 * 2.2): the format and the cards that count for legality, and nothing else of the deck.
 *
 * Deck building, pure. The server judges the rows it has stored, so the question is never sent; it
 * tells the browser when an answer still fits the deck on screen and when to ask again. A new
 * name, tag, note or category leaves it as it was.
 *
 * @module deck/legality-question
 */
import type { Deck, DeckCard } from "./types";

/** The deck fields a legality verdict depends on. */
type JudgedDeck = Pick<
  Deck,
  "format" | "commander" | "partner" | "companion" | "cards"
>;

/** One question about a deck: two decks with the same `key` get the same verdict. */
export interface LegalityQuestion {
  /** Null when the deck holds no card to judge. */
  readonly key: string | null;
  /** The names of the cards judged. */
  readonly heldNames: ReadonlySet<string>;
}

/**
 * The legality question a deck asks.
 *
 * @param deck - the open deck, as the store holds it
 * @returns the question, whatever the order of the deck's rows
 */
export function legalityQuestionOf(deck: JudgedDeck): LegalityQuestion {
  const rows = judgedRows(deck);
  if (rows.length === 0) return { key: null, heldNames: new Set() };
  // A card can be banned in the command zone only (I-42 requirement 3.3), so its slot counts.
  const commanders = new Set([deck.commander, deck.partner]);
  const printings = rows
    .map(
      (card) =>
        `${commanders.has(card) ? "*" : ""}${card.scryfallId ?? card.id}:${card.quantity}`
    )
    .toSorted((left, right) => left.localeCompare(right));
  return {
    key: [deck.format, ...printings].join("|"),
    heldNames: new Set(rows.map((card) => card.name)),
  };
}

/**
 * The command zone, then the deck list. Considering is left out, as the server leaves it out
 * (`cardsCountedForLegality`): it holds ideas, not cards in play.
 */
function judgedRows(deck: JudgedDeck): readonly DeckCard[] {
  const commandZone = [deck.commander, deck.partner, deck.companion].filter(
    (card) => card !== null
  );
  return [
    ...commandZone,
    ...deck.cards.filter((card) => card.zone !== "maybeboard"),
  ];
}
