/**
 * The time an author ends a primer heading with, `{t=12:30}`: where the section starts in the
 * primer's video (I-36 requirement 4.4).
 *
 * Community context, pure.
 * Not responsible for: the times in a video's address (`primer-video`), or what a press does.
 *
 * @module community/primer-timestamp
 */

/** A heading without its closing time, and that time. */
export interface TimedHeading {
  /** The heading's words; the whole heading when it ends with no valid time. */
  readonly text: string;
  /** Seconds from the start of the video, or `null` without a time. */
  readonly startSeconds: number | null;
}

const OPENING = "{t=";
/** `12:30` or `1:02:03`. Without hours, the minutes may pass 59, as in `90:00`. */
const CLOCK = /^(?:(\d{1,2}):([0-5]\d)|(\d{1,3})):([0-5]\d)$/;

/**
 * Splits a heading from the `{t=12:30}` or `{t=1:02:03}` that closes it.
 *
 * Anything else stays part of the heading, as every other unsupported mark in a primer does: a
 * time that is no clock time (`{t=12:60}`), one that something follows, and one with no words
 * before it, which would leave an empty heading.
 *
 * @param heading - the heading as written, without its `#` marks
 * @returns the words and the time; never throws
 */
export function splitPrimerTimestamp(heading: string): TimedHeading {
  const untimed: TimedHeading = { text: heading, startSeconds: null };
  const opening = heading.lastIndexOf(OPENING);
  if (opening < 0 || !heading.endsWith("}")) return untimed;
  const text = heading.slice(0, opening).trimEnd();
  const clock = CLOCK.exec(heading.slice(opening + OPENING.length, -1));
  if (text === "" || clock === null) return untimed;
  const [, hours = "0", minutesOfHour, minutes = "0", seconds] = clock;
  return {
    text,
    startSeconds:
      Number(hours) * 3600 +
      Number(minutesOfHour ?? minutes) * 60 +
      Number(seconds),
  };
}

/**
 * Writes a time as a video player shows it: `12:30`, or `1:02:03` from one hour on.
 *
 * @param totalSeconds - whole seconds, zero or more
 */
export function formatPrimerTimestamp(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return hours === 0
    ? `${minutes}:${seconds}`
    : `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`;
}
