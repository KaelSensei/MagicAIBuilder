/**
 * What `GET /api/decks/[id]/completion` answers, for the route and the panel that will show it
 * (I-76 slice 5).
 *
 * @module deck/completion-answer
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { CompletionCombos } from "./completion-combo-guard";
import type { OwnedCopies } from "./completion-owned-share";
import type { HeldBasicRow } from "./held-basics";
import type { CompletionLine, CompletionProposal } from "./propose-completion";
import type { Deck, DeckCard } from "./types";

/** One owned card of a slot: what a line shows, not the whole Scryfall card. */
export interface CompletionAnswerCard extends Pick<
  CompletionLine,
  "availability" | "jobs"
> {
  readonly scryfallId: string;
  readonly name: string;
  readonly typeLine: string;
  readonly manaValue: number;
  /** The card as a row of the deck, from which the page counts again after a swap or a skip. */
  readonly row: DeckCard;
}

/** One slot: the card proposed, why, and the cards it could take instead. */
export interface CompletionAnswerLine
  extends CompletionAnswerCard, Pick<CompletionLine, "job" | "fills"> {
  /** Printings of `alternativeCards`, best first. */
  readonly alternatives: readonly string[];
}

/** The deck a proposal was made for. Its dates are left out: JSON has none, and no figure reads them. */
export type AnsweredDeck = Omit<Deck, "createdAt" | "updatedAt">;

/** A proposal for one deck, and how much of the collection it was chosen from. */
export interface CompletionAnswer extends Omit<CompletionProposal, "lines"> {
  readonly deckName: string;
  /** The deck's version the proposal was made from, which a write of the whole proposal names (8.1). */
  readonly deckVersion: number;
  /** The rows that already hold a basic of `basicLands`, whose copies an add raises. */
  readonly heldBasics: readonly HeldBasicRow[];
  /** The version of the picking rule (`COMPLETION_RULE_VERSION`). */
  readonly ruleVersion: number;
  /** The deck's target bracket, whose figures the proposal aims at. */
  readonly bracket: BracketLevel;
  /** The deck the proposal completes, with every row it was counted from. */
  readonly deck: AnsweredDeck;
  readonly lines: readonly CompletionAnswerLine[];
  /** Every alternative once; several lines may name the same one. */
  readonly alternativeCards: readonly CompletionAnswerCard[];
  /** Whether two-card combos were looked up, and the cards left out for one. */
  readonly combos: CompletionCombos;
  /**
   * The copies owned of the deck's cards and of the offered ones, from which the page counts the
   * owned share (7.4). A card left out is not owned; the rest of the collection is not sent.
   */
  readonly ownedCopies: readonly OwnedCopies[];
  /** Different cards owned. */
  readonly ownedCards: number;
  /** How many of them were read and could be proposed; fewer than `ownedCards` when some were not. */
  readonly ownedCardsRead: number;
}
