/**
 * The words of the deck projects (I-113 requirement 1.2): no streak, badge, reward, rank, reminder
 * or congratulation, in either language.
 */
import { expect, it } from "vitest";
import { testMessages } from "@/test/intl-catalogs";

const REFUSED_WORDS = {
  en: /streak|badge|level|points?\b|reward|rank|top \d|leaderboard|remind|congrat|well done|complete/i,
  fr: /série|badge|niveau|points?\b|récompense|classement|rang\b|rappel|félicit|bravo|bien joué|terminé/i,
} as const;

it.each(["en", "fr"] as const)(
  "count and never cheer, rank or remind (%s)",
  (locale) => {
    const words = JSON.stringify(testMessages(locale).projects);

    expect(words.length).toBeGreaterThan(1000);
    expect(words).not.toMatch(REFUSED_WORDS[locale]);
  }
);
