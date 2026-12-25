/**
 * The names the offline copy of a deck goes by on a device (I-19): its caches,
 * its page and its worker.
 *
 * Each saved copy has a cache of its own, named after the current generation
 * and the copy, so a new copy is complete before the old one goes. Sentry and
 * Speed Insights caches do not use this prefix, so nothing here touches them.
 *
 * The worker served from `public/` is plain JavaScript that repeats the
 * prefix, the generation and the page paths by hand.
 * `offline-worker.test.ts` runs it and ties them to this module.
 *
 * @module offline/cache-policy
 */

/** Prefix that marks a cache this product owns. */
export const OFFLINE_CACHE_PREFIX = "magicaibuilder-offline-";

/**
 * The cache generation. Bump it, and the worker's `CURRENT` constant with it,
 * when what a copy holds changes so much that an older one must go.
 * Generation 1 stored nothing; generation 2 stores one deck.
 */
export const OFFLINE_CACHE_VERSION = 2;

/** The worker's address. At the root, so that it can answer any page. */
export const OFFLINE_WORKER_PATH = "/offline-sw.js";

/** The local storage key of the lease that lets a copy be read (`lease.ts`). */
export const OFFLINE_LEASE_KEY = "magic-ai-builder:offline-copy:v1";

/** The local storage key of the download under way (`lease.ts`). */
export const OFFLINE_TICKET_KEY = "magic-ai-builder:offline-download:v1";

/**
 * The name that starts every cache of one generation.
 *
 * @param version - the generation, defaulting to {@link OFFLINE_CACHE_VERSION}
 * @returns the Cache Storage name
 */
export function offlineCacheName(
  version: number = OFFLINE_CACHE_VERSION
): string {
  return `${OFFLINE_CACHE_PREFIX}v${version}`;
}

/**
 * The cache that holds one saved copy.
 *
 * @param copyId - the copy's own id, new at each download
 */
export function offlineCopyCacheName(copyId: string): string {
  return `${offlineCacheName()}-${copyId}`;
}

/** Whether a cache belongs to the offline copy, whatever its generation. */
export function isOfflineCacheName(name: string): boolean {
  return name.startsWith(OFFLINE_CACHE_PREFIX);
}

/**
 * The page that reads the saved deck, in one language. It stands outside the
 * localized pages, so it needs neither the session nor their providers.
 *
 * @param locale - a served locale
 */
export function offlinePagePath(locale: string): string {
  return `/offline/${locale}`;
}
