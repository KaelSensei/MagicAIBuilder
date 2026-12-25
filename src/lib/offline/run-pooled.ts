/**
 * Runs one task per item, a few at a time.
 *
 * @module offline/run-pooled
 */

/**
 * Starts the items in order and keeps at most `size` running. It rejects with
 * the first failure and starts nothing more, once the tasks already running
 * have settled, so no task writes after the caller has cleaned up.
 *
 * @param items - what to work on
 * @param size - how many tasks may run at once
 * @param task - the work for one item
 */
export async function runPooled<T>(
  items: readonly T[],
  size: number,
  task: (item: T) => Promise<void>
): Promise<void> {
  const waiting = items.values();
  let hasFailed = false;

  async function work(): Promise<void> {
    for (const item of waiting) {
      if (hasFailed) return;
      try {
        await task(item);
      } catch (error) {
        hasFailed = true;
        throw error;
      }
    }
  }

  const results = await Promise.allSettled(Array.from({ length: size }, work));
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
}
