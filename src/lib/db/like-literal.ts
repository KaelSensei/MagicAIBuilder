/**
 * Text as a `LIKE` pattern that matches only itself.
 *
 * Prisma 6.19 sends `startsWith`, `contains` and `endsWith` as `LIKE`, or `ILIKE` in insensitive
 * mode, and `equals` in insensitive mode as `ILIKE`. It leaves the operand's `%` and `_` as
 * wildcards (`startsWith` and `equals` checked against PostgreSQL 16 on 2026-11-20 and 2026-12-20).
 * PostgreSQL's default escape character is the backslash:
 * https://www.postgresql.org/docs/16/functions-matching.html
 *
 * @module db/like-literal
 */

/**
 * Escapes the wildcards of a text for one of the operators above. Never for a case-sensitive
 * `equals`, nor for `in`: both compare the text itself, so the backslashes would be part of it.
 *
 * @param text - the text to match as it is
 * @returns the pattern
 */
export function likeLiteral(text: string): string {
  return text.replaceAll(/[\\%_]/g, String.raw`\$&`);
}
