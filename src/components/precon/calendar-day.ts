/**
 * How the precon comparison writes a stored `YYYY-MM-DD` day: that calendar
 * day, whatever the reader's time zone.
 *
 * @module precon/calendar-day
 */

/** `next-intl` date options for a stored day. */
export const CALENDAR_DAY = { dateStyle: "long", timeZone: "UTC" } as const;
