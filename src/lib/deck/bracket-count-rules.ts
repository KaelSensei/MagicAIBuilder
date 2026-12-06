/**
 * The ids of the Oracle-text rules behind each count the bracket estimate
 * reads as "Estimated" (I-77 requirements 3.1 and 3.3), for the audit's
 * badges and, later, for a challenge to name (10.1).
 *
 * Deck analysis, method version 1. Each id is owned where its rule lives: the
 * classifier's categories (`classifierRuleId`), the win-speed readings
 * (`FAST_WIN_RULE_IDS`), the restriction wordings (`bracket-restriction-cards`)
 * and the two-card-combo reading of Spellbook's data (`isTwoCardInfiniteCombo`
 * in the combos context). Not responsible for matching a card: the rules do.
 *
 * @module deck/bracket-count-rules
 */
import type { EstimatedCount } from "./bracket-assessment";
import { classifierRuleId } from "./bracket-card-placement";
import {
  EXTRA_TURN_RULE_ID,
  MASS_LAND_DENIAL_RULE_ID,
} from "./bracket-restriction-cards";
import { FAST_WIN_RULE_IDS } from "./bracket-terms";

/**
 * Our reading of a Spellbook variant as an infinite of exactly two named
 * cards (`isTwoCardInfiniteCombo`): the combos are sourced, the reading is ours.
 */
const TWO_CARD_COMBO_RULE_ID = "combos/twoCardInfinite";

/**
 * The rule ids behind each estimated count of method version 1. A count the
 * classifier makes also covers the cards the owner moved; the audit names
 * those "placed by you" (3.2).
 */
export const ESTIMATED_COUNT_RULES: Readonly<
  Record<EstimatedCount, readonly string[]>
> = {
  twoCardCombos: [TWO_CARD_COMBO_RULE_ID],
  massLandDenial: [MASS_LAND_DENIAL_RULE_ID],
  extraTurns: [EXTRA_TURN_RULE_ID],
  ramp: [classifierRuleId("ramp")],
  draw: [classifierRuleId("draw")],
  removal: [classifierRuleId("removal")],
  boardWipes: [classifierRuleId("boardWipe")],
  winConditions: [classifierRuleId("winCondition")],
  fastWins: FAST_WIN_RULE_IDS,
};
