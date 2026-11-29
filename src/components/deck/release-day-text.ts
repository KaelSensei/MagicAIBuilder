/**
 * A preview card's release day in the player's language (I-73 3.5), for the
 * build's corrections and its rejection rules alike.
 *
 * @module deck/release-day-text
 */
import type { useFormatter } from "next-intl";

type Format = ReturnType<typeof useFormatter>;

/**
 * A release day, "YYYY-MM-DD", in the player's language. Read in UTC, the
 * convention of `releaseDayOf`, so no time zone moves it a day.
 *
 * @param format - the player's formatter, from `useFormatter`
 * @param releasesOn - the day the card's set releases
 * @returns for example "February 5, 2027", or "5 février 2027" in French
 */
export function releaseDayText(format: Format, releasesOn: string): string {
  return format.dateTime(new Date(`${releasesOn}T00:00:00Z`), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
