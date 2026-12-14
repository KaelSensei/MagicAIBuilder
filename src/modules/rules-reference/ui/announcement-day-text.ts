/**
 * An announcement's day in the reader's language (I-48).
 *
 * @module rules-reference/ui/announcement-day-text
 */
import type { useFormatter } from "next-intl";

/**
 * A calendar day, `YYYY-MM-DD`, written out. Read in UTC, so no time zone moves it a day.
 *
 * @param format - the reader's formatter, from `useFormatter`
 */
export function announcementDayText(
  format: ReturnType<typeof useFormatter>,
  day: string
): string {
  return format.dateTime(new Date(`${day}T00:00:00Z`), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
