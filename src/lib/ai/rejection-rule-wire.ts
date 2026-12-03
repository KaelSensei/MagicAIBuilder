/**
 * Reads the rules of a rejected build event off the build stream, on the client (I-02 slice 3).
 *
 * AI copilot, pure. The stream is untrusted input: a rule with no code, a code this build does not
 * know, or a value of the wrong kind is skipped, never shown raw. A card name comes from the model,
 * so it is cut to `CARD_NAME_LIMIT` characters; it stays plain text, which the verdict panel hands
 * to next-intl as a value, never as markup.
 * Not responsible for: the codes themselves (`rejection-rule-code`), their wording
 * (`BuildVerdictPanel`).
 *
 * @module ai/rejection-rule-wire
 */
import { isRecord } from "@/lib/guards";
import {
  isRejectionRuleCode,
  type RejectionRule,
  type RejectionRuleCode,
  type RejectionRuleValues,
} from "./rejection-rule-code";

/** The most characters of a card name a rule keeps. The longest printed names run to about 40. */
const CARD_NAME_LIMIT = 80;

/** A release day as `releaseDayOf` writes it, "YYYY-MM-DD". */
const RELEASE_DAY = /^\d{4}-\d{2}-\d{2}$/;

type WireValues = Readonly<Record<string, unknown>>;

/** A card name as plain text, its first `CARD_NAME_LIMIT` characters then "…" when longer. */
function cardName(value: unknown): string | null {
  // A blank name would read as " is banned in Commander.": skip the rule rather than show it.
  if (typeof value !== "string" || value.trim() === "") return null;
  // Counted in code points, so a cut never splits a character in two.
  const characters = Array.from(value);
  if (characters.length <= CARD_NAME_LIMIT) return value;
  return `${characters.slice(0, CARD_NAME_LIMIT).join("")}…`;
}

/**
 * A release day the panel can format; anything else would make an invalid date. A day the
 * calendar lacks fails too: V8 parses "2027-02-30" as 2 March, so the day must read back as given.
 */
function releaseDay(value: unknown): string | null {
  if (typeof value !== "string" || !RELEASE_DAY.test(value)) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString().slice(0, 10) === value ? value : null;
}

function noValues(): RejectionRuleValues["no_commander"] {
  return {};
}

function cardValues(values: WireValues): RejectionRuleValues["banned"] | null {
  const card = cardName(values.card);
  return card === null ? null : { card };
}

function commandZoneValues(
  values: WireValues
): RejectionRuleValues["cannot_share_command_zone"] | null {
  const card = cardName(values.card);
  const commander = cardName(values.commander);
  return card === null || commander === null ? null : { card, commander };
}

function previewValues(
  values: WireValues
): RejectionRuleValues["preview"] | null {
  const card = cardName(values.card);
  const releasesOn = releaseDay(values.releasesOn);
  return card === null || releasesOn === null ? null : { card, releasesOn };
}

function excessValues(
  values: WireValues
): RejectionRuleValues["too_many_cards"] | null {
  const { count } = values;
  return typeof count === "number" && Number.isInteger(count) && count > 0
    ? { count }
    : null;
}

/** How each code's values are read; the record's type makes it cover every code. */
const VALUE_READERS: {
  readonly [C in RejectionRuleCode]: (
    values: WireValues
  ) => RejectionRuleValues[C] | null;
} = {
  invalid_structure: noValues,
  no_commander: noValues,
  card_without_name: noValues,
  invalid_quantity: cardValues,
  unknown_commander: cardValues,
  not_a_commander: cardValues,
  unknown_partner: cardValues,
  cannot_share_command_zone: commandZoneValues,
  banned: cardValues,
  not_legal: cardValues,
  preview: previewValues,
  too_many_cards: excessValues,
};

function ruleWithCode<Code extends RejectionRuleCode>(
  code: Code,
  values: WireValues
): RejectionRule<Code> | null {
  const params = VALUE_READERS[code](values);
  return params === null ? null : { code, params };
}

/**
 * Accepts one rule of a rejected event.
 *
 * @param value - one entry of the event's `rules`, untrusted
 * @returns the rule, or null when its code is missing or unknown or a value is of the wrong kind
 */
export function readRejectionRule(value: unknown): RejectionRule | null {
  if (!isRecord(value) || !isRecord(value.params)) return null;
  if (!isRejectionRuleCode(value.code)) return null;
  return ruleWithCode(value.code, value.params);
}

/**
 * The rules of a rejected event this client can word, in their order.
 *
 * @param values - the event's `rules`, untrusted
 * @returns the readable rules; empty when none is
 */
export function readRejectionRules(
  values: readonly unknown[]
): readonly RejectionRule[] {
  return values.flatMap((value) => {
    const rule = readRejectionRule(value);
    return rule === null ? [] : [rule];
  });
}
