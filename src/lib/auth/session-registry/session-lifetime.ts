/**
 * How long a sign-in lasts, and when a session row stops proving it (I-61
 * requirement 1.3; OWASP ASVS 5.0, 7.1.1 asks for the limits to be documented:
 * `docs/security/security.md`).
 *
 * Identity context. Pure, and safe on the Edge runtime.
 *
 * @module auth/session-registry/session-lifetime
 */

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;

/** A session nobody uses for this long is over. */
export const INACTIVITY_LIMIT_MS = 7 * DAY_MS;

/** A session is over this long after its sign-in, however much it is used. */
export const ABSOLUTE_LIMIT_MS = 30 * DAY_MS;

/** How stale `lastSeenAt` may get before it is written again (requirement 1.4). */
export const LAST_SEEN_RESOLUTION_MS = HOUR_MS;

/** How long the row of a session that has expired is kept (requirement 10.3). */
export const RETENTION_MS = 30 * DAY_MS;

/** What the registry holds about when a session was used, and when it ends. */
export interface SessionRecord {
  readonly lastSeenAt: Date;
  readonly absoluteExpiresAt: Date;
  /** Set when the session was ended before its time; null otherwise. */
  readonly revokedAt: Date | null;
}

/**
 * Whether the session still stands for its player at `now`.
 *
 * `lastSeenAt` can lag an hour behind the last request, so the row gives that
 * hour back: a player who returns within seven days is never refused for a
 * write that was skipped.
 */
export function isLive(
  { lastSeenAt, absoluteExpiresAt, revokedAt }: SessionRecord,
  now: Date
): boolean {
  return (
    revokedAt === null &&
    lastSeenAt.getTime() > idleSince(now).getTime() &&
    now.getTime() < absoluteExpiresAt.getTime()
  );
}

/**
 * The last use before which a session is over at `now` for want of use: what a
 * query compares `lastSeenAt` with, by the same rule as {@link isLive}.
 */
export function idleSince(now: Date): Date {
  return new Date(
    now.getTime() - INACTIVITY_LIMIT_MS - LAST_SEEN_RESOLUTION_MS
  );
}

/** Whether `lastSeenAt` is old enough to be worth a write. */
export function isLastSeenStale(
  { lastSeenAt }: SessionRecord,
  now: Date
): boolean {
  return now.getTime() - lastSeenAt.getTime() >= LAST_SEEN_RESOLUTION_MS;
}

/** When a session opened at `now` ends at the latest. */
export function absoluteExpiryFrom(now: Date): Date {
  return new Date(now.getTime() + ABSOLUTE_LIMIT_MS);
}
