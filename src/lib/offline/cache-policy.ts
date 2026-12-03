/**
 * The offline cache skeleton (I-19 slice 1).
 *
 * A versioned cache name, and nothing else. Slice 1 stores no deck. Every
 * request stays on the network, so a worker cannot answer the site from a
 * stale shell. Registration stays off until the airplane-mode test in slice 6
 * passes (spec rollout: "Flag off until the airplane-mode test passes").
 *
 * Sentry and Speed Insights caches do not use this prefix, so activation
 * never deletes them.
 *
 * The worker served from `public/` is plain JavaScript that repeats this name
 * and prefix by hand. `offline-worker.test.ts` runs it and ties both to this
 * module.
 *
 * @module offline/cache-policy
 */

/** Prefix that marks a cache this product owns. */
export const OFFLINE_CACHE_PREFIX = "magicaibuilder-offline-";

/**
 * The cache generation. Bump it, and the worker's `CACHE` constant with it,
 * when a later slice changes what may be stored. Slice 1 stores nothing.
 */
export const OFFLINE_CACHE_VERSION = 1;

/**
 * The cache name for one generation.
 *
 * @param version - the generation, defaulting to {@link OFFLINE_CACHE_VERSION}
 * @returns the Cache Storage name
 */
export function offlineCacheName(version: number = OFFLINE_CACHE_VERSION): string {
  return `${OFFLINE_CACHE_PREFIX}v${version}`;
}
