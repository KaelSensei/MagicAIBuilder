/**
 * How long ago a stored instant was, in the viewer's words, for the deck's
 * dates and its comments.
 *
 * The age is never in the future. next-intl's `useNow` keeps the instant its
 * component was mounted at, so a deck saved afterwards read "in 24 seconds";
 * the clock moves every minute here. What is left, an instant within the last
 * minute or ahead of a player's slow clock, reads "just now".
 *
 * @module hooks/useTimeAgo
 */
import { useFormatter, useNow, useTranslations } from "next-intl";

const MINUTE_MS = 60 * 1000;

/** The viewer's clock, and how it words an instant. */
export interface TimeAgo {
  /** The instant ages are counted to; at most a minute old. */
  readonly now: Date;
  /** @returns "2 days ago", or "just now" up to a minute old and for the future */
  readonly timeAgo: (instant: Date) => string;
}

/** Words the age of instants, again every minute. */
export function useTimeAgo(): TimeAgo {
  const t = useTranslations("deck.dates");
  const format = useFormatter();
  const now = useNow({ updateInterval: MINUTE_MS });

  return {
    now,
    timeAgo: (instant) =>
      now.getTime() - instant.getTime() < MINUTE_MS
        ? t("justNow")
        : format.relativeTime(instant, now),
  };
}
