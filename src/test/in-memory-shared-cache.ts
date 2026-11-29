/**
 * An in-memory shared Scryfall cache: a `SharedCache` whose table keeps its
 * rows in a `Map`, so an adapter that reads through the card cache can be
 * tested without Prisma and without mocking `@/lib/db/prisma`.
 *
 * The table does what the Prisma tables of `shared-cache.ts` do: `find` by
 * row key, `save` as an upsert, `prune` rows cached before a date or outside
 * the `srv1:` namespace, and `count`. Its limits are those of `CARD_CACHE`
 * unless a test overrides them.
 *
 * @module test/in-memory-shared-cache
 */
import type { Prisma } from "@prisma/client";
import { MAX_CARD_CACHE_BYTES, MAX_CARD_CACHE_ROWS } from "@/lib/cache-limits";
import type { SharedCache } from "@/lib/scryfall/shared-cache";
import { SHARED_CACHE_NAMESPACE } from "@/lib/scryfall/shared-cache-keys";

/** One stored row. */
export interface InMemoryCacheRow {
  readonly data: Prisma.JsonValue;
  readonly cachedAt: Date;
}

/** The cache, and its rows for seeding and assertions. */
export interface InMemorySharedCache {
  readonly cache: SharedCache;
  readonly rows: Map<string, InMemoryCacheRow>;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The value a `Json` column gives back: a JSON round trip, as PostgreSQL
 * stores it. `JSON.parse` is typed `any`, which satisfies `JsonValue`
 * without an assertion (the pattern of `lib/db/json-payload.ts`).
 */
function asStored(value: Prisma.InputJsonValue): Prisma.JsonValue {
  const text = JSON.stringify(value);
  return JSON.parse(text);
}

/**
 * @param limits - overrides of the card cache's TTL and caps
 * @returns an empty card cache
 */
export function inMemoryCardCache(
  limits: Partial<Pick<SharedCache, "ttlMs" | "maxBytes" | "maxRows">> = {}
): InMemorySharedCache {
  const rows = new Map<string, InMemoryCacheRow>();
  const cache: SharedCache = {
    name: "cards",
    ttlMs: ONE_DAY_MS,
    maxBytes: MAX_CARD_CACHE_BYTES,
    maxRows: MAX_CARD_CACHE_ROWS,
    ...limits,
    table: {
      find: async (rowKey) => rows.get(rowKey) ?? null,
      save: async (rowKey, data, cachedAt) => {
        rows.set(rowKey, { data: asStored(data), cachedAt });
      },
      prune: async (expiredBefore) => {
        for (const [rowKey, row] of rows) {
          const retired = !rowKey.startsWith(SHARED_CACHE_NAMESPACE);
          if (retired || row.cachedAt < expiredBefore) rows.delete(rowKey);
        }
      },
      count: async () => rows.size,
    },
  };
  return { cache, rows };
}
