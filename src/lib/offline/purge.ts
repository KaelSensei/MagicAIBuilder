/**
 * Takes the saved deck off this device (I-19 requirement 3.1).
 *
 * Every way in or out of an account calls it before the session changes, and
 * every page can, so it is small and always loaded: a chunk that failed to
 * load would leave the deck behind.
 *
 * @module offline/purge
 */
import {
  isOfflineCacheName,
  OFFLINE_LEASE_KEY,
  OFFLINE_TICKET_KEY,
  OFFLINE_WORKER_PATH,
} from "./cache-policy";

/** A sign-out never waits longer than this for the browser to delete files. */
const DEADLINE_MS = 3_000;

const KEYS = [OFFLINE_LEASE_KEY, OFFLINE_TICKET_KEY] as const;

/** Runs a storage access; `fallback` where the browser blocks its storage. */
function safely<T>(access: () => T, fallback: T): T {
  try {
    return access();
  } catch {
    return fallback;
  }
}

/** This product's offline caches; none where the browser has no Cache Storage. */
async function offlineCaches(): Promise<readonly string[]> {
  if (typeof caches === "undefined") return [];
  return (await caches.keys()).filter(isOfflineCacheName);
}

async function deleteCaches(): Promise<void> {
  const names = await offlineCaches();
  await Promise.all(names.map((name) => caches.delete(name)));
}

async function stopWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter(({ active }) => active?.scriptURL.endsWith(OFFLINE_WORKER_PATH))
      .map((registration) => registration.unregister())
  );
}

/**
 * Withdraws the lease at once, then deletes the copy, any unfinished download
 * and the worker. It never rejects. If the browser fails to delete a file, the
 * copy can no longer be opened, and the next page load deletes it
 * (`OfflineCopyGuard`).
 */
export async function purgeOfflineCopy(): Promise<void> {
  for (const key of KEYS) {
    safely(() => window.localStorage.removeItem(key), undefined);
  }
  await Promise.race([
    Promise.allSettled([deleteCaches(), stopWorker()]),
    new Promise((resolve) => setTimeout(resolve, DEADLINE_MS)),
  ]);
}

/**
 * Deletes the saved deck, then changes the session. Every sign-in and sign-out
 * goes through it: a sign-in too, because the session it replaces may be
 * another player's, and without a connection nothing would tell them apart.
 * `offline-purge-callers.test.ts` holds every caller to it.
 *
 * @param change - signs in or out
 * @returns what `change` returns
 */
export async function afterOfflinePurge<T>(
  change: () => Promise<T>
): Promise<T> {
  await purgeOfflineCopy();
  return change();
}

/** Whether this device holds a saved deck, a download or what is left of one. */
export async function hasOfflineTrace(): Promise<boolean> {
  const hasRecord = safely(
    () => KEYS.some((key) => window.localStorage.getItem(key) !== null),
    false
  );
  if (hasRecord) return true;
  return (await offlineCaches().catch(() => [])).length > 0;
}
