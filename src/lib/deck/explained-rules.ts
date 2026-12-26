/**
 * Which rule of the game stands behind a warning, and in which formats the product explains it
 * (I-27 slice 1).
 *
 * Format-rules context, pure, in the builder's first load: it decides whether a warning offers a
 * "Why?". The explanations and their sources load on the first press
 * (`components/deck/WarningWhy`), so nothing here may import them.
 *
 * A warning class with no entry in `RULE_BEHIND_WARNING` offers nothing; the test beside this file
 * lists each of them with the reason, and fails on a class it does not know.
 *
 * @module deck/explained-rules
 */
import type { CommanderRuleId } from "./commander-rules-check";
import type { DeckWarning } from "./deck-warning";
import type { FormatSwitchProblem } from "./format-switch";
import type { DeckFormat } from "./formats";
import type { LegalityViolationReason } from "./legality";

/**
 * A rule with an authored explanation. The last three are Wizards' Commander brackets, a guideline
 * with no rule in the Comprehensive Rules (I-27 slice 5).
 */
export type ExplainedRule =
  | "colorIdentity"
  | "singleton"
  | "banList"
  | "deckSize"
  | "gameChangers"
  | "twoCardCombos"
  | "targetBracket";

/** Every class of warning about a deck, whichever surface draws it. */
export type WarningClass =
  | DeckWarning["kind"]
  /** The estimated bracket above the target (`target-mismatch.ts`). */
  | "targetMismatch"
  | LegalityViolationReason
  | FormatSwitchProblem
  | CommanderRuleId;

/** The rule behind each class of warning that has an explanation. */
export const RULE_BEHIND_WARNING = {
  colorIdentity: "colorIdentity",
  copies: "singleton",
  banned: "banList",
  bannedCards: "banList",
  incompleteDeck: "deckSize",
  size: "deckSize",
  gameChangers: "gameChangers",
  gameChangerFloor: "gameChangers",
  twoCardCombos: "twoCardCombos",
  targetMismatch: "targetBracket",
} as const satisfies Partial<Record<WarningClass, ExplainedRule>>;

/**
 * The rules explained in each format. Brawl plays by Commander's rules with its own changes
 * (CR 903.12a); its ban list is left out, since the dated list this build holds is Commander's.
 * Duel Commander and Oathbreaker follow rules of their own, outside the Comprehensive Rules.
 * Wizards wrote the brackets for Commander games only (`formatReadsGameChangers`).
 */
const EXPLAINED_IN: Readonly<
  Partial<Record<DeckFormat, ReadonlySet<ExplainedRule>>>
> = {
  commander: new Set(Object.values(RULE_BEHIND_WARNING)),
  brawl: new Set(["colorIdentity", "singleton", "deckSize"]),
};

/**
 * The rule to explain beside a warning.
 *
 * @param warning - the class of the warning
 * @param format - the format whose rules the warning applies
 * @returns the rule, or null when this class or this format has no authored explanation
 */
export function ruleToExplain(
  warning: WarningClass,
  format: DeckFormat
): ExplainedRule | null {
  const rules: Partial<Record<WarningClass, ExplainedRule>> =
    RULE_BEHIND_WARNING;
  const rule = rules[warning];
  return rule && EXPLAINED_IN[format]?.has(rule) ? rule : null;
}
