/**
 * Rule addresses and cross-references in the Comprehensive Rules (I-47 3.3 and 3.4).
 *
 * Rules reference context, pure. A rule's address is `?rule=903.9a`: its chapter is the first
 * three digits, and its paragraph carries the id `ruleAnchorId` gives. Rule text refers to other
 * rules as "rule 704" or "rules 702.140 and 601.2a"; those numbers become links.
 *
 * @module rules-reference/domain/rule-addresses
 */

const RULE = /* @__PURE__ */ String.raw`\d{3}(?:\.\d+[a-z]?)?`;
const WHOLE_RULE = /* @__PURE__ */ new RegExp(
  String.raw`^(\d{3})(?:\.\d+[a-z]?)?$`
);
/** "rule 704", "rules 702.140 and 601.2a", "rules 100.1, 100.2, or 100.3". */
const REFERENCE = /* @__PURE__ */ new RegExp(
  String.raw`\brules? ${RULE}(?:(?:,? and |,? or |, )${RULE})*`,
  "g"
);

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
  for (const reference of text.matchAll(REFERENCE)) {
    for (const number of reference[0].matchAll(new RegExp(RULE, "g"))) {
      const start = reference.index + number.index;
      if (start > plainFrom)
        segments.push({ text: text.slice(plainFrom, start) });
      segments.push({ text: number[0], rule: number[0] });
      plainFrom = start + number[0].length;
    }
  }
  if (plainFrom < text.length) segments.push({ text: text.slice(plainFrom) });
  return segments;
}

/** The address of a rule on the rules page, opened at its paragraph. */
export function ruleHref(rule: string): string {
  return `/rules/comprehensive?rule=${rule}#${ruleAnchorId(rule)}`;
}
