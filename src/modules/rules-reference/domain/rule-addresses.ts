/**
 * Rule addresses and cross-references in the Comprehensive Rules (I-47 3.3 and 3.4).
 *
 * Rules reference context, pure. A rule's address is `?rule=903.9a`: its chapter is the first
 * three digits, and its paragraph carries the id `ruleAnchorId` gives. Rule text refers to other
 * rules as "rule 704" or "rules 702.140 and 601.2a"; those numbers become links.
 *
 * @module rules-reference/domain/rule-addresses
 */

const RULE = /\d{3}(?:\.\d+[a-z]?)?/g;
const WHOLE_RULE = /^(\d{3})(?:\.\d+[a-z]?)?$/;
/** The word that makes the number after it a reference: "rule 704". */
const INTRODUCES_RULE = /\brules? $/;
/** The longest introduction, "rules ", and the character before it, which shows where the word starts. */
const INTRODUCTION_LENGTH = 7;
/** What links a number to the reference before it: "rules 100.1, 100.2, or 100.3". */
const LIST_SEPARATORS: ReadonlySet<string> = new Set([
  ", ",
  " and ",
  " or ",
  ", and ",
  ", or ",
]);

/** A piece of rule text: plain, or the number of a rule it refers to. */
export interface RuleTextSegment {
  readonly text: string;
  /** Set when the piece is a rule number to link to. */
  readonly rule?: string;
}

/**
 * The chapter a rule number belongs to.
 *
 * @param rule - a `?rule=` value as given, unchecked
 * @returns the three-digit chapter, or null when `rule` is not a rule number
 */
export function chapterOfRule(rule: string): string | null {
  return WHOLE_RULE.exec(rule)?.[1] ?? null;
}

/** The id of a rule's paragraph, which a URL fragment can name: `903.9a` → `rule-903-9a`. */
export function ruleAnchorId(rule: string): string {
  return `rule-${rule.replaceAll(".", "-")}`;
}

/**
 * Splits rule text around the rule numbers it refers to, in order; joined, the pieces give the
 * text back. A number not introduced by "rule" or "rules" stays text.
 */
export function ruleTextSegments(text: string): readonly RuleTextSegment[] {
  const segments: RuleTextSegment[] = [];
  let plainFrom = 0;
  for (const { 0: number, index: start } of text.matchAll(RULE)) {
    const before = text.slice(plainFrom, start);
    const continuesList = plainFrom > 0 && LIST_SEPARATORS.has(before);
    if (!continuesList && !isIntroduced(text, start)) continue;

    if (before !== "") segments.push({ text: before });
    segments.push({ text: number, rule: number });
    plainFrom = start + number.length;
  }
  if (plainFrom < text.length) segments.push({ text: text.slice(plainFrom) });
  return segments;
}

/** Whether the number at `start` follows the word "rule" or "rules". */
function isIntroduced(text: string, start: number): boolean {
  const before = text.slice(Math.max(0, start - INTRODUCTION_LENGTH), start);
  return INTRODUCES_RULE.test(before);
}

/** The address of a rule on the rules page, opened at its paragraph. */
export function ruleHref(rule: string): string {
  return `/rules/comprehensive?rule=${rule}#${ruleAnchorId(rule)}`;
}
