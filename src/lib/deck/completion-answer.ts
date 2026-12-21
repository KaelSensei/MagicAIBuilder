/**
 * What `GET /api/decks/[id]/completion` answers, for the route and the panel that will show it
 * (I-76 slice 5).
 *
 * @module deck/completion-answer
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { CompletionCombos } from "./completion-combo-guard";
import type { HeldBasicRow } from "./held-basics";
import type { CompletionLine, CompletionProposal } from "./propose-completion";

/** One proposed card: what a line shows, not the whole Scryfall card. */
export interface CompletionAnswerLine extends Pick<
  CompletionLine,
  "availability" | "fills"
> {
  readonly scryfallId: string;
  readonly name: string;
  readonly typeLine: string;
  readonly manaValue: number;
}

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
  readonly lines: readonly CompletionAnswerLine[];
  /** Whether two-card combos were looked up, and the cards left out for one. */
  readonly combos: CompletionCombos;
  /** Different cards owned. */
  readonly ownedCards: number;
  /** How many of them were read and could be proposed; fewer than `ownedCards` when some were not. */
  readonly ownedCardsRead: number;
}
