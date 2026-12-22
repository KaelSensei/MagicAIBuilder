/**
 * Turns a proposal into what the completion route answers (I-76 slice 5).
 *
 * Deck building, pure. Not responsible for: reading the deck and the collection
 * (`completion-read.ts`) or choosing the cards (`propose-completion.ts`).
 *
 * @module deck/completion-answer-of
 */
import type {
  CompletionAnswer,
  CompletionAnswerCard,
} from "./completion-answer";
import { alternativesIn, type CheckedProposal } from "./completion-combo-guard";
import { heldBasicRows } from "./held-basics";
import {
  COMPLETION_RULE_VERSION,
  type CompletionAlternative,
} from "./propose-completion";
import { makeDeckCard } from "./store-card-faces";
import type { Deck } from "./types";

/** A checked proposal and what it was made from. */
export interface AnsweredProposal extends CheckedProposal {
  readonly deck: Deck;
  /** The deck's stored version when it was read. */
  readonly version: number;
  /** Different cards owned, and how many of them were read. */
  readonly ownedCards: number;
  readonly ownedCardsRead: number;
}

/** The route's answer: each card once, as a line shows it. */
export function completionAnswerOf({
  deck,
  version,
  proposal,
  combos,
  ownedCards,
  ownedCardsRead,
}: AnsweredProposal): CompletionAnswer {
  const { createdAt: _createdAt, updatedAt: _updatedAt, ...answered } = deck;
  return {
    ...proposal,
    combos,
    deck: answered,
    deckName: deck.name,
    deckVersion: version,
    heldBasics: heldBasicRows(deck.cards, proposal.basicLands.basics),
    ruleVersion: COMPLETION_RULE_VERSION,
    bracket: deck.targetBracket,
    lines: proposal.lines.map((line) => ({
      ...answerCardOf(line),
      job: line.job,
      fills: line.fills,
      alternatives: line.alternatives.map(({ card }) => card.id),
    })),
    alternativeCards: alternativesIn(proposal.lines).map(answerCardOf),
    ownedCards,
    ownedCardsRead,
  };
}

const answerCardOf = ({
  card,
  availability,
  jobs,
}: CompletionAlternative): CompletionAnswerCard => ({
  scryfallId: card.id,
  name: card.name,
  typeLine: card.type_line,
  manaValue: card.cmc,
  availability,
  jobs,
  row: makeDeckCard(card),
});
