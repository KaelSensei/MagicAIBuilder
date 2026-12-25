/**
 * Client text made safe for a line-structured prompt.
 *
 * AI copilot, shared by the prompt builders of the server and by the deck brief
 * the builder page reads. It holds no schema, so a page that imports it does not
 * load Zod (I-71 slice 7); the routes' request schemas are in
 * `lib/validation/ai`.
 *
 * @module ai/prompt-text
 */

/**
 * A run of whitespace or control characters. `\s` covers the Unicode line and
 * paragraph separators (U+2028, U+2029); `\p{Cc}` covers CR, LF, NEL, NUL and
 * every other control character.
 */
const LINE_BREAKS_AND_WHITESPACE = /[\s\p{Cc}]+/gu;

/**
 * Turns client text into one bounded line of prompt data.
 *
 * Every prompt is line-structured: section headings such as `TASK:` and rows
 * such as `- Theme: …` start a line. So the text loses every line break and
 * control character, and its length is capped. Printable characters stay: an
 * apostrophe or a quote is part of a card name ("Urza's Saga",
 * `Henzie "Toolbox" Torre`), a French elision or a mana symbol (`{G}`), and the
 * model must read it verbatim to name the card back. A caller that wraps the
 * text in a delimiter escapes that delimiter itself.
 *
 * @param input - text sent by the client
 * @param maxLen - maximum length in UTF-16 code units
 * @returns the text on one line, whitespace collapsed, trimmed and capped
 */
export function sanitizeForPrompt(input: string, maxLen = 100): string {
  return input
    .replaceAll(LINE_BREAKS_AND_WHITESPACE, " ")
    .trim()
    .slice(0, maxLen);
}
