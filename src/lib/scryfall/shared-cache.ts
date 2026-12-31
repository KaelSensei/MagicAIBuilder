/**
 * The shared Scryfall cache, read through on the server.
 *
 * A fresh row is served as stored. On a miss, or a row past its TTL, the server
 * fetches Scryfall itself, stores its own copy and serves it. No client body is
 * ever stored: there is no write path but this one.
 *
 * Every write first prunes expired rows and rows outside the current key
 * namespace (those written before the server was the only writer), then
 * refuses to add a row once the table holds its cap. A page too large to store
 * is still served. Two concurrent fills may each pass the count, so the cap is
 * soft by a few rows.
 *
 * The cache only saves time, so its database may not cost the visitor much of
 * it: a read is given up after three seconds of silence, and the cache is then
 * left alone for ten. Prisma alone waits 5 s for a connection to open and 10 s
 * for one to be free (Sentry MAGIC-AI-BUILDER-D and K, December 2026).
 */
import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { answerWithin } from "@/lib/async/answer-within";
import { toJsonPayload } from "@/lib/db/json-payload";
import { logger } from "@/lib/logger";
import type { RateLimitDecision } from "@/lib/rate-limit";
import {
  MAX_CARD_CACHE_BYTES,
  MAX_CARD_CACHE_ROWS,
  MAX_SEARCH_CACHE_BYTES,
  MAX_SEARCH_CACHE_ROWS,
} from "@/lib/cache-limits";
import { SHARED_CACHE_NAMESPACE } from "./shared-cache-keys";
import type { UpstreamResult } from "./server-fetch";

const LOG_CONTEXT = "Shared Scryfall cache";

/** Longer than waking the database takes: 1.3 s in production on 2026-12-31. */
const ANSWER_WITHIN_MS = 3_000;

/** How long a silent cache is left alone, reads and writes alike. */
const PAUSE_MS = 10_000;

/** Until when each silent cache is left alone, in milliseconds since 1970. */
const pausedUntil = new WeakMap<SharedCache, number>();

function isPaused(cache: SharedCache): boolean {
  return Date.now() < (pausedUntil.get(cache) ?? 0);
}

/** The cache's database neither answered nor refused in time. */
class SharedCacheTimeout extends Error {
  constructor() {
    super("No answer in time: the cache is left alone for a moment");
  }
}

type CachedRow = { readonly data: Prisma.JsonValue; readonly cachedAt: Date };

/** The calls the read-through makes on one cache table. */
type CacheTable = {
  readonly find: (rowKey: string) => Promise<CachedRow | null>;
  readonly save: (
    rowKey: string,
    data: Prisma.InputJsonValue,
    cachedAt: Date
  ) => Promise<void>;
  /** Deletes rows cached before `expiredBefore` and rows outside the namespace. */
  readonly prune: (expiredBefore: Date) => Promise<void>;
  readonly count: () => Promise<number>;
};

/** One shared cache: where its rows live and how they are bounded. */
export type SharedCache = {
  readonly name: "search" | "cards";
  readonly table: CacheTable;
  readonly ttlMs: number;
  readonly maxBytes: number;
  readonly maxRows: number;
};

/** Search pages, keyed `srv1:<sha256>`, kept 1 h. */
export const SEARCH_CACHE: SharedCache = {
  name: "search",
  ttlMs: 60 * 60 * 1000,
  maxBytes: MAX_SEARCH_CACHE_BYTES,
  maxRows: MAX_SEARCH_CACHE_ROWS,
  table: {
    find: (cacheKey) =>
      prisma.scryfallSearchCache.findUnique({
        where: { cacheKey },
        select: { data: true, cachedAt: true },
      }),
    save: async (cacheKey, data, cachedAt) => {
      await prisma.scryfallSearchCache.upsert({
        where: { cacheKey },
        create: { cacheKey, data, cachedAt },
        update: { data, cachedAt },
      });
    },
    prune: async (expiredBefore) => {
      await prisma.scryfallSearchCache.deleteMany({
        where: {
          OR: [
            { cachedAt: { lt: expiredBefore } },
            { NOT: { cacheKey: { startsWith: SHARED_CACHE_NAMESPACE } } },
          ],
        },
      });
    },
    count: () => prisma.scryfallSearchCache.count(),
  },
};

/** Cards by Scryfall id, keyed `srv1:<id>`, kept 24 h. */
export const CARD_CACHE: SharedCache = {
  name: "cards",
  ttlMs: 24 * 60 * 60 * 1000,
  maxBytes: MAX_CARD_CACHE_BYTES,
  maxRows: MAX_CARD_CACHE_ROWS,
  table: {
    find: (scryfallId) =>
      prisma.cardCache.findUnique({
        where: { scryfallId },
        select: { data: true, cachedAt: true },
      }),
    save: async (scryfallId, data, cachedAt) => {
      await prisma.cardCache.upsert({
        where: { scryfallId },
        create: { scryfallId, data, cachedAt },
        update: { data, cachedAt },
      });
    },
    prune: async (expiredBefore) => {
      await prisma.cardCache.deleteMany({
        where: {
          OR: [
            { cachedAt: { lt: expiredBefore } },
            { NOT: { scryfallId: { startsWith: SHARED_CACHE_NAMESPACE } } },
          ],
        },
      });
    },
    count: () => prisma.cardCache.count(),
  },
};

/** How a read ended, for the route to turn into a response. */
export type ReadThroughOutcome<T> =
  | { readonly kind: "hit"; readonly data: Prisma.JsonValue }
  | { readonly kind: "filled"; readonly data: T }
  | { readonly kind: "throttled"; readonly retryAfterMs: number }
  | { readonly kind: "not_found" }
  | { readonly kind: "upstream_failed" };

/** A read's outcome, and whether a database call failed along the way. */
export type ReadThrough<T> = {
  readonly outcome: ReadThroughOutcome<T>;
  readonly dbFailed: boolean;
};

/** Where a miss is filled from, and who may cause one. */
export type FillSource<T> = {
  /** Spends one unit of the caller's fill budget; called only on a miss. */
  readonly allowFill: () => Promise<RateLimitDecision>;
  /** The server's own request to Scryfall. */
  readonly fetchOwnCopy: () => Promise<UpstreamResult<T>>;
};

/**
 * Logs a database call that failed. A silence goes to `warn`: the visitor was
 * served in time, and a sleeping database needs nobody's attention.
 */
function logDbError(
  cache: SharedCache,
  step: "read" | "write",
  error: unknown
): void {
  if (error instanceof SharedCacheTimeout) {
    logger.warn(error.message, LOG_CONTEXT, { cache: cache.name, step });
    return;
  }
  logger.error(
    error instanceof Error ? error.message : "unknown",
    LOG_CONTEXT,
    { cache: cache.name, step }
  );
}

/** A fill that brought no copy back: refused by the queue, or failed. */
type FailedFill = Extract<
  UpstreamResult<unknown>,
  { readonly kind: "failed" | "blocked" }
>;

/**
 * Logs a fill that brought no copy back. A fill the Scryfall queue refused
 * during a 429 block goes to `info`: the queue logged that block once at
 * `warn`, and a line per refused fill would repeat it. A failure stays a
 * `warn`, with Scryfall's status.
 */
function logFailedFill(cache: SharedCache, upstream: FailedFill): void {
  if (upstream.kind === "blocked") {
    logger.info("Scryfall fill not sent during a 429 block", LOG_CONTEXT, {
      cache: cache.name,
    });
    return;
  }
  logger.warn("Scryfall fill failed", LOG_CONTEXT, {
    cache: cache.name,
    status: upstream.status,
  });
}

async function readFresh(
  cache: SharedCache,
  rowKey: string,
  now: Date
): Promise<CachedRow | null> {
  const row = await cache.table.find(rowKey);
  if (row === null) return null;
  return now.getTime() - row.cachedAt.getTime() <= cache.ttlMs ? row : null;
}

/**
 * What a read found, or `miss` when the database gave no answer: it failed, it
 * stayed silent past the limit, or it is being left alone after a silence. The
 * failure is logged; a read not sent is not.
 */
async function readOrMiss<T>(
  cache: SharedCache,
  read: () => Promise<T>,
  miss: T
): Promise<{ readonly found: T; readonly dbFailed: boolean }> {
  if (isPaused(cache)) return { found: miss, dbFailed: true };
  try {
    const found = await answerWithin(
      read(),
      ANSWER_WITHIN_MS,
      () => new SharedCacheTimeout()
    );
    return { found, dbFailed: false };
  } catch (error) {
    if (error instanceof SharedCacheTimeout) {
      pausedUntil.set(cache, Date.now() + PAUSE_MS);
    }
    logDbError(cache, "read", error);
    return { found: miss, dbFailed: true };
  }
}

/** A copy the server fetched from Scryfall itself, under its row key. */
export type OwnCopy = { readonly rowKey: string; readonly value: unknown };

function byteSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

/**
 * Stores each copy no larger than the cache's byte cap, as long as the table
 * has room under its row cap. Expired and retired rows are pruned once first,
 * then the table is counted once for the whole batch.
 */
async function storeOwnCopies(
  cache: SharedCache,
  copies: readonly OwnCopy[],
  now: Date
): Promise<void> {
  if (isPaused(cache)) return;
  const storable = copies.filter(
    (copy) => byteSize(copy.value) <= cache.maxBytes
  );
  if (storable.length === 0) return;
  await cache.table.prune(new Date(now.getTime() - cache.ttlMs));
  const room = cache.maxRows - (await cache.table.count());
  await Promise.all(
    storable
      .slice(0, Math.max(room, 0))
      .map((copy) =>
        cache.table.save(copy.rowKey, toJsonPayload(copy.value), now)
      )
  );
}

/**
 * The fresh entries of many row keys, read together, for a caller that fills
 * its misses in batches. A database failure never fails the read: it is
 * logged, and every key then reads as a miss. Nor does a silent database hold
 * it for more than three seconds.
 *
 * @param cache - the cache to read
 * @param rowKeys - namespaced row keys
 * @param now - the instant each entry's age is measured at
 * @returns the stored body of each fresh entry, by row key
 */
export async function readFreshEntries(
  cache: SharedCache,
  rowKeys: readonly string[],
  now: Date
): Promise<ReadonlyMap<string, Prisma.JsonValue>> {
  const { found } = await readOrMiss(
    cache,
    async () => {
      const fresh = new Map<string, Prisma.JsonValue>();
      await Promise.all(
        rowKeys.map(async (rowKey) => {
          const row = await readFresh(cache, rowKey, now);
          if (row) fresh.set(rowKey, row.data);
        })
      );
      return fresh;
    },
    new Map<string, Prisma.JsonValue>()
  );
  return found;
}

/**
 * Stores copies the server fetched from Scryfall itself, within the cache's
 * byte and row caps. A database failure is logged, never thrown: the caller
 * has its copies whether or not they were stored.
 *
 * Each row is written by its own upsert, all of them at once and not in a
 * transaction: each row is a self-contained cache entry, so a partial batch
 * leaves only fewer entries cached.
 *
 * @param cache - the cache to write
 * @param copies - each copy under its namespaced row key
 * @param now - the instant the copies were fetched
 */
export async function storeServerCopies(
  cache: SharedCache,
  copies: readonly OwnCopy[],
  now: Date
): Promise<void> {
  try {
    await storeOwnCopies(cache, copies, now);
  } catch (error) {
    logDbError(cache, "write", error);
  }
}

/**
 * Serves one entry of a shared cache, filling a miss from Scryfall.
 *
 * A database failure never fails the read: the entry is then fetched from
 * Scryfall, and `dbFailed` says so. Nor does a silent database hold it for more
 * than three seconds; the cache is then left alone for ten, and nothing is
 * stored meanwhile.
 *
 * @param cache - the cache to read
 * @param rowKey - the entry's namespaced row key
 * @param source - the fill budget and the server's Scryfall request
 * @returns the outcome, and whether a database call failed
 */
export async function readThrough<T>(
  cache: SharedCache,
  rowKey: string,
  source: FillSource<T>
): Promise<ReadThrough<T>> {
  const now = new Date();
  const stored = await readOrMiss(
    cache,
    () => readFresh(cache, rowKey, now),
    null
  );
  if (stored.found) {
    return {
      outcome: { kind: "hit", data: stored.found.data },
      dbFailed: false,
    };
  }
  let { dbFailed } = stored;

  const budget = await source.allowFill();
  if (!budget.allowed) {
    return {
      outcome: { kind: "throttled", retryAfterMs: budget.retryAfterMs },
      dbFailed,
    };
  }

  const upstream = await source.fetchOwnCopy();
  if (upstream.kind === "not_found") return { outcome: upstream, dbFailed };
  if (upstream.kind === "failed" || upstream.kind === "blocked") {
    logFailedFill(cache, upstream);
    return { outcome: { kind: "upstream_failed" }, dbFailed };
  }

  try {
    await storeOwnCopies(cache, [{ rowKey, value: upstream.data }], now);
  } catch (error) {
    dbFailed = true;
    logDbError(cache, "write", error);
  }
  return { outcome: { kind: "filled", data: upstream.data }, dbFailed };
}
