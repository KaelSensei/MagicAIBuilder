/**
 * Where each authored explanation of a rule comes from, and the shape of its texts (I-27 slices 1,
 * 2, 4 and 5).
 *
 * Format-rules context, pure. It loads with the texts, on the first "Why?"
 * (`components/deck/WarningWhy`), never with the builder. The texts are written by a person in
 * `messages/<locale>/rule-explanations.json`; no model and no provider has a part in them. The test
 * beside this file checks each cited rule against the bundled Comprehensive Rules, and each limit of
 * a bracket against the table the estimate reads (`constants/brackets`).
 *
 * Not responsible for: which warning offers which rule (`explained-rules.ts`).
 *
 * @module deck/rule-explanations
 */
import {
  BRACKET_RULES_SOURCE,
  type BracketRulesSource,
} from "@/lib/constants/brackets";
import { COMMANDER_ANNOUNCEMENTS } from "@/modules/format-rules";
import type { ExplainedRule } from "./explained-rules";
import type { DeckFormat } from "./formats";

/** The texts of one language, by format then by rule: one `rule-explanations.json`. */
export type ExplanationTexts = Readonly<
  Partial<Record<DeckFormat, Readonly<Partial<Record<ExplainedRule, string>>>>>
>;

/** What an explanation is sourced from. */
export type ExplanationSource =
  /** Rules of the Comprehensive Rules, the most telling first. */
  | {
      readonly kind: "comprehensiveRules";
      readonly rules: readonly string[];
    }
  /** Wizards' Commander banned list; `changedOn` is the day, `YYYY-MM-DD`, it last changed. */
  | { readonly kind: "commanderBanList"; readonly changedOn: string }
  /** Wizards' text on the Commander brackets, by its date and address. */
  | ({ readonly kind: "bracketText" } & BracketRulesSource);

/** The edition of the Comprehensive Rules the explanations were read against, `YYYY-MM-DD`. */
export const RULES_READ_ON = "2026-11-06";

const CITED_RULES: Readonly<
  Partial<
    Record<
      DeckFormat,
      Readonly<Partial<Record<ExplainedRule, readonly string[]>>>
    >
  >
> = {
  commander: {
    colorIdentity: ["903.4", "903.5c", "903.5d"],
    singleton: ["903.5b", "101.1"],
    deckSize: ["903.5a", "702.124b"],
  },
  // CR 903.12a: Brawl takes Commander's rules, so those are cited after the rule that says so.
  brawl: {
    colorIdentity: ["903.12a", "903.4", "903.5c", "903.5d", "903.12e"],
    singleton: ["903.12a", "903.5b", "101.1"],
    deckSize: ["903.12d"],
  },
};

/** The explanation of a rule in a format, or null when none was written. */
export function explanationText(
  texts: ExplanationTexts,
  format: DeckFormat,
  rule: ExplainedRule
): string | null {
  return texts[format]?.[rule] ?? null;
}

/** The source of an explanation, or null for a rule and a format that have none. */
export function explanationSource(
  format: DeckFormat,
  rule: ExplainedRule
): ExplanationSource | null {
  switch (rule) {
    case "banList":
      return format === "commander" ? commanderBanList() : null;
    case "gameChangers":
    case "twoCardCombos":
    case "targetBracket":
      return format === "commander"
        ? { kind: "bracketText", ...BRACKET_RULES_SOURCE }
        : null;
    default: {
      const rules = CITED_RULES[format]?.[rule];
      return rules ? { kind: "comprehensiveRules", rules } : null;
    }
  }
}

/** The Commander banned list, dated by the last announcement that moved a card on or off it. */
function commanderBanList(): ExplanationSource | null {
  const last = COMMANDER_ANNOUNCEMENTS.findLast(({ changes }) =>
    changes.some((change) => change.list === "banned")
  );
  return last ? { kind: "commanderBanList", changedOn: last.date } : null;
}
