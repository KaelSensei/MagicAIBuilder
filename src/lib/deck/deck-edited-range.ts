/**
 * The "last edited" ranges of the library's filter (I-01, the library filter
 * line of `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, pure. A range is a length of time before now, not a
 * run of calendar days: the filter compares instants, as the "Updated" sort
 * does, so the player's time zone and a clock change have no effect on it.
 *
 * @module deck/deck-edited-range
 */

/** The ranges the filter offers, in the order it shows them. */
export const EDITED_RANGES = [
  "last7Days",
  "last30Days",
  "over6Months",
] as const;

/** One range of last edits. */
export type EditedRange = (typeof EDITED_RANGES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The longest six months of the calendar (1 March to 1 September), so a deck
 * is never said to be older than six months before it is.
 */
const SIX_MONTHS_DAYS = 184;

/**
 * Whether a last edit falls in the range. An edit dated after `now`, from a
 * server whose clock runs ahead, is a recent one.
 *
 * @param editedAt - the deck's `updatedAt`, the date the library sorts on
 * @param range - the range chosen
 * @param now - the current instant
 */
export function isEditedWithin(
  editedAt: Date,
  range: EditedRange,
  now: Date
): boolean {
  const ageInDays = (now.getTime() - editedAt.getTime()) / DAY_MS;
  switch (range) {
    case "last7Days":
      return ageInDays <= 7;
    case "last30Days":
      return ageInDays <= 30;
    case "over6Months":
      return ageInDays > SIX_MONTHS_DAYS;
    default: {
      const unreachable: never = range;
      return unreachable;
    }
  }
}
