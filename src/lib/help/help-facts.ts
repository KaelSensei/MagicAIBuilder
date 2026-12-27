/**
 * What the help articles quote from the code: the official brackets' names and
 * limits, and the limits of a file import, of an account and of a Commander
 * deck, so that no article types a number that the code can change (I-64
 * requirement 2.4).
 *
 * Site context, pure.
 *
 * @module help/help-facts
 */
import type { SupportedLocale } from "@/i18n/routing";
import {
  MAX_PASSWORD_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
} from "@/lib/auth/password-policy";
import { EVENT_RETENTION_MS } from "@/lib/auth/security-log/security-log";
import {
  ABSOLUTE_LIMIT_MS,
  INACTIVITY_LIMIT_MS,
} from "@/lib/auth/session-registry/session-lifetime";
import { BRACKET_RULES_SOURCE } from "@/lib/constants/brackets";
import { getFormatConfig } from "@/lib/deck/formats";
import { bracketFacts, type BracketWords } from "@/lib/glossary/bracket-facts";
import { DECKLIST_FILE_LIMITS } from "@/lib/import/decklist-files";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "@/lib/social/username-rule";

const BYTES_PER_MEGABYTE = 1_000_000;
const DAY_MS = 24 * 60 * 60_000;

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
    commanderDeckSize: format(getFormatConfig("commander").deckSize),
    minPassword: format(MIN_PASSWORD_CHARACTERS),
    maxPassword: format(MAX_PASSWORD_CHARACTERS),
    idleSessionDays: format(INACTIVITY_LIMIT_MS / DAY_MS),
    longestSessionDays: format(ABSOLUTE_LIMIT_MS / DAY_MS),
    securityLogDays: format(EVENT_RETENTION_MS / DAY_MS),
    minUsername: format(USERNAME_MIN_LENGTH),
    maxUsername: format(USERNAME_MAX_LENGTH),
  } as const;
}

/** The name of a fact an article may quote. */
export type HelpFact = keyof ReturnType<typeof helpFacts>;
