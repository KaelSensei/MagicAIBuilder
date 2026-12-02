/**
 * How long the browser waits before it asks for the commitment index again
 * after failed loads (I-16 slice 6).
 *
 * Collection context, pure. Every deck row and search result that mounts asks
 * for the index; after a failure, the wait keeps those rows from sending one
 * request each to a route that is failing.
 *
 * @module collection/commitment-retry
 */

/** The wait after one failure. */
const FIRST_RETRY_DELAY_MS = 10_000;
/** The longest wait, however many failures in a row. */
const LONGEST_RETRY_DELAY_MS = 5 * 60_000;

/**
 * The wait before the next load of the commitment index.
 *
 * @param failuresInARow - failed loads since the last one that succeeded; 1 or more
 * @returns milliseconds: 10 s after one failure, doubling with each further
 *   failure, at most 5 minutes
 */
export function commitmentRetryDelay(failuresInARow: number): number {
  return Math.min(
    FIRST_RETRY_DELAY_MS * 2 ** (failuresInARow - 1),
    LONGEST_RETRY_DELAY_MS
  );
}
