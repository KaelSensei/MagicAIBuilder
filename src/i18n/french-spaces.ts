/**
 * The spaces French typography ties to its punctuation: before « ; », « : »,
 * « ? » and « ! », and inside the guillemets.
 *
 * Internationalisation, pure. The catalog is written with plain spaces, which
 * a line may break at, so a « ? » or a « » » could start a line on a phone.
 * The rule runs once, where the messages are loaded (`request.ts`), instead of
 * in hundreds of strings that the next translator would have to remember.
 *
 * @module i18n/french-spaces
 */
import type { AbstractIntlMessages } from "next-intl";

/** U+00A0, the no-break space the catalog already uses. */
const NO_BREAK_SPACE = "\u00a0";

/**
 * A space before the punctuation, or on the inner side of a guillemet. A `::`
 * starts an ICU number skeleton (`{average, number, ::.0}`), not a sentence's
 * colon.
 */
const TIED_SPACE = / (?=[;?!»]|:(?!:))|(?<=«) /g;

/**
 * The messages with those spaces made no-break ones.
 *
 * @param messages - the French catalog, or a part of it
 */
export function withFrenchSpaces(
  messages: AbstractIntlMessages
): AbstractIntlMessages {
  return Object.fromEntries(
    Object.entries(messages).map(([key, message]) => [
      key,
      typeof message === "string"
        ? message.replace(TIED_SPACE, NO_BREAK_SPACE)
        : withFrenchSpaces(message),
    ])
  );
}
