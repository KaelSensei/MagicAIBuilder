/**
 * A time limit on work that cannot be aborted, such as a database query.
 *
 * Shared by the rate-limit store and the shared Scryfall cache, whose callers
 * have another way to answer. For a `fetch`, use `withRequestDeadline`, which
 * also stops the request.
 *
 * @module lib/async/answer-within
 */

/**
 * The answer, unless it takes too long. The work itself goes on: whatever it
 * ends with after the limit is ignored, a rejection included.
 *
 * @param answer - the work, already started
 * @param limitMs - how long to wait for it, in milliseconds
 * @param tooLate - builds the error to reject with once the limit has passed
 * @throws what `answer` rejects with, or `tooLate()`
 */
export async function answerWithin<T>(
  answer: Promise<T>,
  limitMs: number,
  tooLate: () => Error
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(tooLate()), limitMs);
  });
  try {
    return await Promise.race([answer, limit]);
  } finally {
    clearTimeout(timer);
  }
}
