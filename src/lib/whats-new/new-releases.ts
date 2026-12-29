/**
 * Which releases are new for a reader of `/whats-new` (I-52 requirement 1.8).
 *
 * Site context, pure. What an account has seen is a version, not a date: a
 * release can reach production days after the date written in its note, and two
 * can share a day, so a date would hide a note nobody had read. A version needs
 * no clock either.
 *
 * @module whats-new/new-releases
 */
import type { Release } from "./release-note";

/** What this module reads of a release. */
type DatedVersion = Pick<Release, "version" | "releasedOn">;

/** What the server knows of a signed-in reader. */
export interface ReleaseReader {
  /** The newest version the page has shown them; null before their first visit. */
  readonly seenVersion: string | null;
  readonly joinedAt: Date;
}

const DAY_MS = 24 * 60 * 60_000;

/** How long a release stays recent for a guest (I-52 requirement 1.8). */
const RECENT_DAYS = 14;

/** The calendar day in UTC, `YYYY-MM-DD`: such days compare as text. */
function dayOf(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/** Below zero when `a` comes before `b`: by number, so that 0.9.0 comes before 0.10.0. */
export function compareVersions(a: string, b: string): number {
  return a.localeCompare(b, "en", { numeric: true });
}

/**
 * The versions that are new for an account, in the order given.
 *
 * Before their first visit, they are the releases dated after the day the
 * account was created and no later than today: a new player is told of no old
 * release, and one who joined long ago of all they may have missed.
 *
 * @param now - the server's clock
 */
export function newReleaseVersions(
  releases: readonly DatedVersion[],
  { seenVersion, joinedAt }: ReleaseReader,
  now: Date
): readonly string[] {
  const joinedOn = dayOf(joinedAt);
  const today = dayOf(now);
  return releases
    .filter(({ version, releasedOn }) =>
      seenVersion === null
        ? releasedOn > joinedOn && releasedOn <= today
        : compareVersions(version, seenVersion) > 0
    )
    .map(({ version }) => version);
}

/** The versions older than one: those a visit that showed it may replace. */
export function versionsBefore(
  releases: readonly DatedVersion[],
  shown: string
): readonly string[] {
  return releases
    .filter(({ version }) => compareVersions(version, shown) < 0)
    .map(({ version }) => version);
}

/**
 * Whether a release came out in the last 14 days, which is all a guest is
 * told: nothing about them is stored.
 *
 * @param releasedOn - `YYYY-MM-DD`
 */
export function isRecentRelease(releasedOn: string, now: Date): boolean {
  const oldest = dayOf(new Date(now.getTime() - RECENT_DAYS * DAY_MS));
  return releasedOn >= oldest && releasedOn <= dayOf(now);
}
