/**
 * Starts the offline worker (I-19), the only place that registers one.
 *
 * It runs when a player saves a deck and never before, so a device without a
 * saved deck has no worker, and `purgeOfflineCopy` removes it with the deck.
 *
 * @module offline/start-worker
 */
import { OFFLINE_WORKER_PATH } from "./cache-policy";

/** A worker this small starts at once; a browser that does not is given up on. */
const DEADLINE_MS = 10_000;

/**
 * Registers the worker and waits until it runs.
 *
 * `updateViaCache: "none"` makes the browser read the script from the site,
 * never from its HTTP cache, each time it checks for an update, so a repaired
 * or emptied worker reaches the device at its next page load.
 *
 * @throws when the browser refuses it, or it does not start in time
 */
export async function startOfflineWorker(): Promise<void> {
  const { serviceWorker } = navigator;
  await serviceWorker.register(OFFLINE_WORKER_PATH, {
    scope: "/",
    updateViaCache: "none",
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error("The offline worker did not start")),
      DEADLINE_MS
    );
  });
  try {
    await Promise.race([serviceWorker.ready, tooLate]);
  } finally {
    clearTimeout(timer);
  }
}
