/**
 * How the offline copy words a size and a date (I-19).
 *
 * @module components/offline/use-offline-text
 */
import { useFormatter } from "next-intl";

const BYTES_PER_MEGABYTE = 1_000_000;

/** The two formats, in the reader's language. */
export interface OfflineText {
  /** A size in megabytes, such as "5.9 MB". */
  readonly size: (bytes: number) => string;
  /**
   * A date and time on the device's own clock, such as "Dec 25, 2026, 3:02 PM":
   * the page was rendered on a server, whose time zone is not the reader's.
   */
  readonly moment: (milliseconds: number) => string;
}

/** The formats of the language the page is in. */
export function useOfflineText(): OfflineText {
  const format = useFormatter();
  return {
    size: (bytes) =>
      format.number(bytes / BYTES_PER_MEGABYTE, {
        style: "unit",
        unit: "megabyte",
        maximumFractionDigits: 1,
      }),
    moment: (milliseconds) =>
      format.dateTime(new Date(milliseconds), {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
  };
}
