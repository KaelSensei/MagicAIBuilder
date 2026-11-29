/**
 * How long a server caller should wait after Scryfall refused a request for
 * its rate limit, so the platform route (I-50 slice 1) can answer 503 with a
 * `Retry-After` instead of an empty result.
 *
 * Two refusals look alike. The runtime's queue refuses a request without
 * sending it while a 429 block runs (`ScryfallBlockedError`), and knows when
 * the block ends. Scryfall's own 429 answer starts that block, but its caller
 * sees only the status, so it waits Scryfall's documented 30 seconds
 * (`RATE_LIMIT_BLOCK_MS`, https://scryfall.com/docs/api/rate-limits, read
 * 2026-11-26).
 *
 * @module scryfall/rate-limit-wait
 */
import { ScryfallApiError } from "./api-error";
import { RATE_LIMIT_BLOCK_MS, ScryfallBlockedError } from "./request-queue";

const TOO_MANY_REQUESTS = 429;

/** The shortest wait reported: one second, the smallest `Retry-After`. */
const MIN_WAIT_MS = 1_000;

/**
 * @param error - what a Scryfall request rejected with
 * @param nowMs - the current time, in epoch milliseconds
 * @returns the milliseconds to wait, at least one second; or null when the
 *   error is not a rate-limit refusal
 */
export function rateLimitWaitMs(error: unknown, nowMs: number): number | null {
  if (error instanceof ScryfallBlockedError) {
    return Math.max(error.blockedUntil - nowMs, MIN_WAIT_MS);
  }
  if (error instanceof ScryfallApiError && error.status === TOO_MANY_REQUESTS) {
    return RATE_LIMIT_BLOCK_MS;
  }
  return null;
}
