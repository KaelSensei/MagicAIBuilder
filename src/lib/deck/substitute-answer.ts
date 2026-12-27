/**
 * What `POST /api/decks/[id]/completion/substitute` answers, for the route and the deck row's dialog
 * (I-76 slice 10).
 *
 * @module deck/substitute-answer
 */
import type { CompletionCandidate } from "./propose-completion";
import type { CompletionAnswer } from "./completion-answer";
import type { SlotRoleMatch } from "./slot-roles";

/** One owned card that may take the place of the card asked about. */
export interface SubstituteAnswerCard extends Pick<
  CompletionCandidate,
  "availability"
> {
  /** The printing owned, which a swap names. */
  readonly scryfallId: string;
  readonly name: string;
  readonly typeLine: string;
  readonly manaValue: number;
  /** The jobs of the replaced card that it does too, each with its own text; at least one. */
  readonly sharedJobs: readonly SlotRoleMatch[];
}

/** Up to three owned cards for the place of one card, or that the player owns that card already. */
export type SubstituteAnswer =
  | { readonly kind: "owned" }
  | ({
      readonly kind: "proposed";
      /** The version the proposal was made from, which the swap names (8.1). */
      readonly deckVersion: number;
      /** `SUBSTITUTE_RULE_VERSION`. */
      readonly ruleVersion: number;
      readonly missing: {
        readonly manaValue: number;
        /** What it does in this deck; empty for a land or a wording not recognised. */
        readonly jobs: readonly SlotRoleMatch[];
      };
      /** Best first. */
      readonly substitutes: readonly SubstituteAnswerCard[];
    } & Pick<
      CompletionAnswer,
      "bracket" | "combos" | "drops" | "ownedCards" | "ownedCardsRead"
    >);
