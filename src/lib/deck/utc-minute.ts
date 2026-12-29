/**
 * The minute a saved version of a deck is named after (I-76 requirement 8.1).
 *
 * Deck building, pure.
 *
 * @module deck/utc-minute
 */

/** `2026-12-20 18:05`: the minute in UTC, the same whatever the player's time zone. */
export const utcMinute = (date: Date): string =>
  date.toISOString().slice(0, 16).replace("T", " ");
