"use client";
/**
 * The sentence beside each count's badge in the bracket audit: where the
 * count comes from, its date when one is known, and, for an estimated count,
 * the ids of the rules that made it (I-77 requirements 3.1 and 3.3).
 *
 * Deck building (ui). It words what the assessment holds and computes
 * nothing: the rule ids come from `estimatedCountRules`, the Spellbook date
 * from `comboSource`, the Game Changers list's date from
 * `gameChangersSource`. A date the assessment does not hold is never guessed:
 * the sentence says it has none.
 *
 * @module deck/use-bracket-count-detail
 */
import { useFormatter, useTranslations } from "next-intl";
import type {
  BracketAssessment,
  Certainty,
  CountKey,
} from "@/lib/deck/bracket-assessment";

/** How the audit writes a source's date: the calendar day, as the source dates it. */
export const AUDIT_DATE_FORMAT = {
  dateStyle: "long",
  timeZone: "UTC",
} as const;

/** Words the source of one count of the assessment, by its key and badge. */
export type CountDetail = (key: CountKey, certainty: Certainty) => string;

/**
 * The words of each count's source in one assessment.
 *
 * @param assessment - the assessment the audit shows
 * @returns a function giving the sentence beside a count's badge
 */
export function useBracketCountDetail(
  assessment: BracketAssessment
): CountDetail {
  const t = useTranslations("deck.bracketAudit.source");
  const format = useFormatter();
  const rules: Readonly<Partial<Record<CountKey, readonly string[]>>> =
    assessment.estimatedCountRules;
  const { comboSource } = assessment;
  const spellbookDate =
    comboSource.kind === "commanderSpellbook" ? comboSource.fetchedAt : null;
  const gameChangersDate = format.dateTime(
    new Date(assessment.gameChangersSource.date),
    AUDIT_DATE_FORMAT
  );

  const estimatedDetail = (key: CountKey): string => {
    const ruleIds = (rules[key] ?? []).join(", ");
    if (key !== "twoCardCombos") return t("rules", { ruleIds });
    if (spellbookDate === null) return t("spellbookUndated", { ruleIds });
    const date = format.dateTime(new Date(spellbookDate), AUDIT_DATE_FORMAT);
    return t("spellbook", { ruleIds, date });
  };

  return (key, certainty) => {
    switch (certainty) {
      case "exact":
        return key === "gameChangers"
          ? t("gameChangers", { date: gameChangersDate })
          : t("cardData");
      case "sourced":
        return t("sourced");
      case "estimated":
        return estimatedDetail(key);
      default: {
        const unknown: never = certainty;
        return unknown;
      }
    }
  };
}
