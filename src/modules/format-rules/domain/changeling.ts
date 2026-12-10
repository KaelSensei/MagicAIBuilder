/**
 * Changeling: the keyword that makes a card every creature type, in every
 * zone and outside the game.
 *
 * Format-rules context, domain layer: a pure reading of Oracle text, shared by
 * the server and the browser. Rule: CR 702.73a, "Changeling is a
 * characteristic-defining ability. 'Changeling' means 'This object is every
 * creature type.' This ability works everywhere, even outside the game."
 * (Comprehensive Rules of 2026-08-07, `modules/rules-reference`.) So a
 * changeling card has every creature type of CR 205.3m during deck
 * construction, before any game begins.
 *
 * @module format-rules/changeling
 */

/** Reminder text, which has no game function (CR 207.2a). */
const REMINDER_TEXT = /\([^()]*\)/g;

/** The keyword, as a keyword line spells it once lower-cased. */
const CHANGELING = "changeling";

/**
 * Whether a card has changeling: a keyword line that is "Changeling", or that
 * lists it among other keywords, such as "Flying, changeling".
 *
 * @param oracleText - The Oracle text of the face that is read, in English
 * @returns True when one of its keyword lines gives the card changeling
 */
export function hasChangeling(oracleText: string): boolean {
  return oracleText
    .split("\n")
    .some((line) =>
      line
        .replace(REMINDER_TEXT, "")
        .split(",")
        .some((keyword) => keyword.trim().toLowerCase() === CHANGELING)
    );
}
