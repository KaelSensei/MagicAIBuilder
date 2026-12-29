/**
 * Whether two themes are the same one, read as text.
 *
 * Deck analysis, I-102 slice 2. The deck store and the Theme panel compare the
 * theme on screen with the one the server holds. PostgreSQL keeps a `jsonb`
 * object's keys in an order of its own
 * (https://www.postgresql.org/docs/16/datatype-json.html, read 2026-12-27), so
 * the two are written in one order before they are compared. In a module of
 * its own because the store is in the builder's first load, where the reader
 * of a stored theme (`stored-theme.ts`) has no place.
 *
 * @module deck/theme-key
 */

/** Every field of a theme and of its handles, in the order the text names them. */
const THEME_FIELDS = [
  "handles",
  "match",
  "countBasics",
  "kind",
  "value",
  "ignoreLeadingThe",
];

/**
 * A theme as text, the same for the same theme whatever the order of its keys.
 *
 * @param theme - a theme, or `null` or `undefined` for a deck without one
 */
export function themeKey(theme: unknown): string {
  return JSON.stringify(theme ?? null, THEME_FIELDS);
}
