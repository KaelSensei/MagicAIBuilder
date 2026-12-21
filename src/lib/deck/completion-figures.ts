/**
 * The figures of a deck before and after a completion proposal (I-76 requirement 7.4): its average
 * mana value, and its Game Changers against the limit of its target bracket.
 *
 * Deck building, pure. Not responsible for: the figures themselves. They are the Stats panel's
 * (`computeDeckStats`), so the completion page and the builder never disagree on the same deck.
 *
 * @module deck/completion-figures
 */
import {
  BRACKET_DEFINITIONS,
  type BracketLevel,
} from "@/lib/constants/brackets";
import { computeDeckStats } from "./stats";
import type { Deck } from "./types";

/** What the summary reads of one deck. */
export interface DeckFigures {
  /** The deck's nonland cards, command zone left out; 0 when there is none. */
  readonly averageManaValue: number;
  /** Copies in the main deck and the command zone; the companion stays outside the deck. */
  readonly gameChangers: number;
}

/** The same figures for the deck as it is and for the deck with the proposed cards. */
export interface CompletionFigures {
  readonly before: DeckFigures;
  readonly after: DeckFigures;
  /** Most Game Changers the target bracket allows; null when it sets no limit (11.3). */
  readonly gameChangerLimit: number | null;
}

/**
 * Reads the figures on each side of a proposal.
 *
 * @param deck - the deck as it is
 * @param projected - the same deck with the proposed cards
 * @param bracket - the deck's target bracket
 */
export function completionFiguresOf(
  deck: Deck,
  projected: Deck,
  bracket: BracketLevel
): CompletionFigures {
  const { maxGameChangers } = BRACKET_DEFINITIONS[bracket];
  return {
    before: figuresOf(deck),
    after: figuresOf(projected),
    // The answer travels as JSON, which has no Infinity.
    gameChangerLimit: Number.isFinite(maxGameChangers) ? maxGameChangers : null,
  };
}

function figuresOf(deck: Deck): DeckFigures {
  const { avgCmc, gameChangersCount } = computeDeckStats(deck);
  return { averageManaValue: avgCmc, gameChangers: gameChangersCount };
}
