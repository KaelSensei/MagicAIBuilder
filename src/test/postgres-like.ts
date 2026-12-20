/**
 * PostgreSQL's `LIKE` rules for the in-memory databases of the tests: `%` is any run of
 * characters, `_` is one character, and a backslash takes the next character as it is.
 *
 * Prisma 6.19 sends `startsWith` and `equals` in insensitive mode as `ILIKE` and leaves the
 * operand's own wildcards in place (checked against PostgreSQL 16 on 2026-11-20 and 2026-12-20),
 * so a fake that compared the text itself would hide a pattern that matches too much.
 *
 * @module test/postgres-like
 */

/** One character as a regular expression that matches only itself. */
function literal(char: string): string {
  return char.replaceAll(/[.*+?^${}()|[\]\\/]/g, String.raw`\$&`);
}

/**
 * `LIKE`, or `ILIKE`, with the default escape character.
 *
 * @param text - the stored value
 * @param pattern - the pattern as sent
 * @param insensitive - true for `ILIKE`
 * @throws when the pattern ends with a lone backslash, as PostgreSQL does
 */
export function likeMatches(
  text: string,
  pattern: string,
  insensitive: boolean
): boolean {
  let source = "";
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === "\\") {
      index += 1;
      const escaped = pattern[index];
      if (escaped === undefined)
        throw new Error("LIKE pattern must not end with escape character");
      source += literal(escaped);
    } else if (char === "%") source += ".*";
    else if (char === "_") source += ".";
    else source += literal(char ?? "");
  }
  return new RegExp(`^${source}$`, insensitive ? "is" : "s").test(text);
}
