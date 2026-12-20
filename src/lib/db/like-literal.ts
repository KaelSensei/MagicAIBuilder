/**
 * Text as a `LIKE` pattern that matches only itself.
 *
 * Prisma 6.19 sends `startsWith`, and `equals` in insensitive mode, as `ILIKE` with the operand's
 * `%` and `_` left as wildcards (checked against PostgreSQL 16 on 2026-11-20 and 2026-12-20).
 * PostgreSQL's default escape character is the backslash.
 *
 * @module db/like-literal
 */

/**
 * Escapes the wildcards of a text for a case-insensitive `equals`, or a `startsWith`.
 *
 * @param text - the text to match as it is
 * @returns the pattern
 */
export function likeLiteral(text: string): string {
  return text.replaceAll(/[\\%_]/g, String.raw`\$&`);
}
