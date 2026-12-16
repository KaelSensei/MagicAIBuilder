/**
 * Rules reference context: the pure entry point (ADR 0002).
 *
 * The parsed shape of the Comprehensive Rules and the search over it, as
 * readonly data and pure functions from `domain/` (with the Game Changers
 * grouped by Wizards' categories), safe on the server, in the
 * browser and in the Edge middleware. Reading the bundled file is in
 * `server.ts`; the pages are imported by path under `ui/`.
 *
 * @module rules-reference
 */
export {
  chapterOfRule,
  ruleAnchorId,
  ruleHref,
  ruleTextSegments,
  type RuleTextSegment,
} from "@/modules/rules-reference/domain/rule-addresses";
export { BUNDLED_RULES_EFFECTIVE_ON } from "@/modules/rules-reference/domain/effective-date";
export {
  searchComprehensiveRules,
  type ComprehensiveRules,
  type GlossaryEntry,
  type RuleParagraph,
  type RulesChapter,
  type RulesSearchResult,
  type RulesSection,
} from "@/modules/rules-reference/domain/comprehensive-rules";
export {
  cardNamesToReview,
  decksToNotify,
  decksToReview,
  type DeckToReview,
  type HeldCard,
  type ReviewBracket,
} from "@/modules/rules-reference/domain/decks-to-review";
export {
  groupGameChangers,
  type GameChangerGroup,
  type GameChangerGroupId,
} from "@/modules/rules-reference/domain/game-changer-groups";
