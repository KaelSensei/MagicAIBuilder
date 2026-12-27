/**
 * What the help articles quote from the code: the official brackets' names and
 * limits, and the limits of a file import, so that no article types a number
 * that the code can change (I-64 requirement 2.4).
 *
 * Site context, pure.
 *
 * @module help/help-facts
 */
import type { SupportedLocale } from "@/i18n/routing";
import { BRACKET_RULES_SOURCE } from "@/lib/constants/brackets";
import { bracketFacts, type BracketWords } from "@/lib/glossary/bracket-facts";
import { DECKLIST_FILE_LIMITS } from "@/lib/import/decklist-files";

const BYTES_PER_MEGABYTE = 1_000_000;

/**
 * The facts an article may quote, worded in one language.
 *
 * @returns the text of each fact, by the name an article gives it
 */
export function helpFacts(locale: SupportedLocale, words: BracketWords) {
  const { format } = new Intl.NumberFormat(locale);
  const day = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  });

  return {
    ...bracketFacts(locale, words),
    bracketsDate: day.format(new Date(BRACKET_RULES_SOURCE.date)),
    maxFiles: format(DECKLIST_FILE_LIMITS.maxFiles),
    maxFileMegabytes: format(
      DECKLIST_FILE_LIMITS.maxBytes / BYTES_PER_MEGABYTE
    ),
    maxLines: format(DECKLIST_FILE_LIMITS.maxLines),
  } as const;
}

/** The name of a fact an article may quote. */
export type HelpFact = keyof ReturnType<typeof helpFacts>;
