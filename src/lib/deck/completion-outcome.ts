/**
 * What a deck becomes with the cards of a completion: its jobs, its figures, and the basic lands
 * that fill its land slots (I-76 requirements 6.2, 7.1 and 7.4).
 *
 * Deck building, pure. The engine answers it with its proposal, and the page reads it again when the
 * player swaps or skips a card, so a figure never depends on who counted it. Not responsible for:
 * choosing the cards, or the jobs left short.
 *
 * @module deck/completion-outcome
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import { splitBasicLands, type BasicLandSplit } from "./basic-land-split";
import {
  completionFiguresOf,
  type CompletionFigures,
} from "./completion-figures";
import { deckRolesOf, meterOf, type RoleMeterEntry } from "./completion-jobs";
import { landFormulaOf } from "./land-formula-of";
import type { LandCountTarget } from "./mana-base-tables";
import type { Deck } from "./types";

/** The completed deck, as the page's summary shows it. */
export interface CompletionOutcome {
  /** The basics that fill the land slots, for the deck with the proposed cards (6.2). */
  readonly basicLands: BasicLandSplit;
  /** Every job of the bracket's targets, lands aside, in the guide's order. */
  readonly meter: readonly RoleMeterEntry[];
  /** Karsten's land count (I-58 slice 1) for the deck with the proposed cards, as the Mana base
   * check reads it (6.2). Information only: no slot count reads it. Null outside Commander. */
  readonly landFormula: LandCountTarget | null;
  /** The deck's figures before and after the proposal (7.4). The basics move neither: the average
   * reads nonland cards, and no basic is a Game Changer. */
  readonly figures: CompletionFigures;
}

/** The deck on both sides of a completion. */
export interface CompletedDeck {
  readonly deck: Deck;
  /** The same deck with the proposed cards, without the basics. */
  readonly projected: Deck;
  readonly bracket: BracketLevel;
  /** How many slots are kept for lands. */
  readonly landSlots: number;
}

/** Reads the completed deck once for every figure. */
export function completionOutcomeOf({
  deck,
  projected,
  bracket,
  landSlots,
}: CompletedDeck): CompletionOutcome {
  return {
    basicLands: splitBasicLands(projected, landSlots),
    meter: meterOf(deckRolesOf(deck), deckRolesOf(projected), bracket),
    landFormula: landFormulaOf(projected),
    figures: completionFiguresOf(deck, projected, bracket),
  };
}
