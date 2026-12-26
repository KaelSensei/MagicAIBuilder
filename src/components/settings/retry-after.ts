/**
 * How long a rate-limited answer asks the player to wait, for the account
 * settings.
 *
 * Browser only.
 *
 * @module components/settings/retry-after
 */

/**
 * Reads the delay of a `Retry-After` header in its delay-seconds form, the
 * one `rateLimitResponse` sends (`src/lib/api/route-kit.ts`). The HTTP-date
 * form (RFC 9110 §10.2.3, https://www.rfc-editor.org/rfc/rfc9110#section-10.2.3,
 * read 2026-11-20) is not sent by this app and reads as unknown.
 *
 * @returns the seconds to wait, or null when the answer does not say
 */
export function retryAfterSeconds(response: Response): number | null {
  const header = response.headers.get("Retry-After");
  if (header === null || !/^\d+$/.test(header.trim())) return null;
  const seconds = Number(header.trim());
  return seconds > 0 ? seconds : null;
}

/** Rounds a delay up to whole minutes, never below one. */
export function minutesFrom(seconds: number): number {
  return Math.max(1, Math.ceil(seconds / 60));
}
