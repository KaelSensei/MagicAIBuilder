// @vitest-environment node
/**
 * How long the shared Scryfall cache may hold a visitor when its database does not answer.
 *
 * Twice in production the database stayed silent: asleep, or with every connection taken. The
 * visitor then waited 5 to 10 seconds for a cache the page can do without (Sentry
 * MAGIC-AI-BUILDER-D, 2026-12-26, and MAGIC-AI-BUILDER-K, 2026-12-31).
 *
 * The real helpers of `shared-cache.ts` run against the in-memory table, on fake timers.
 *
 * @module scryfall/shared-cache.deadline.test
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { aScryfallCard } from "@/test/builders/scryfall";
import { inMemoryCardCache } from "@/test/in-memory-shared-cache";
import {
  readFreshEntries,
  readThrough,
  type FillSource,
  type SharedCache,
} from "./shared-cache";
import { cardCacheRowKey } from "./shared-cache-keys";
import type { ScryfallCard } from "./types";

const BOLT = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000001",
  name: "Lightning Bolt",
});
const ROW_KEY = cardCacheRowKey(BOLT.id);
const OTHER_ROW_KEY = cardCacheRowKey("00000000-0000-4000-8000-000000000002");
/** Named apart from Scryfall's copy, to tell a stored answer from a fetched one. */
const STORED_COPY = { id: BOLT.id, name: "Stored copy" };

const fromScryfall: FillSource<ScryfallCard> = {
  allowFill: async () => ({ allowed: true }),
  fetchOwnCopy: async () => ({ kind: "found", data: BOLT }),
};

type Find = SharedCache["table"]["find"];

/** A card cache whose reads end as told, and the calls made to it. */
function cacheReading(find: Find) {
  const { cache, rows } = inMemoryCardCache();
  const finds = vi.fn(find);
  return {
    cache: { ...cache, table: { ...cache.table, find: finds } },
    rows,
    finds,
  };
}

/** The database does not answer, and does not refuse either. */
const silent: Find = () => new Promise(() => undefined);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a shared cache whose database does not answer", () => {
  it("holds the visitor three seconds at most, then serves Scryfall's copy", async () => {
    const { cache } = cacheReading(silent);
    const served = vi.fn();
    void readThrough(cache, ROW_KEY, fromScryfall).then(served);

    await vi.advanceTimersByTimeAsync(3_000);

    expect(served).toHaveBeenCalledWith({
      outcome: { kind: "filled", data: BOLT },
      dbFailed: true,
    });
  });

  it("still serves a copy that arrives just before the limit, as when the database wakes up", async () => {
    const { cache } = cacheReading(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () => resolve({ data: STORED_COPY, cachedAt: new Date() }),
            2_999
          )
        )
    );
    const reading = readThrough(cache, ROW_KEY, fromScryfall);

    await vi.advanceTimersByTimeAsync(2_999);

    expect(await reading).toEqual({
      outcome: { kind: "hit", data: STORED_COPY },
      dbFailed: false,
    });
  });

  it("is reported as a warning, since the visitor was served", async () => {
    const { cache } = cacheReading(silent);
    const reading = readThrough(cache, ROW_KEY, fromScryfall);

    await vi.advanceTimersByTimeAsync(3_000);
    await reading;

    expect(logger.error).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledExactlyOnceWith(
      "No answer in time: the cache is left alone for a moment",
      "Shared Scryfall cache",
      { cache: "cards", step: "read" }
    );
  });

  it("does not make the same visitor wait again to store the copy", async () => {
    const { cache, rows } = cacheReading(silent);
    const reading = readThrough(cache, ROW_KEY, fromScryfall);

    await vi.advanceTimersByTimeAsync(3_000);
    await reading;

    expect(rows.size).toBe(0);
  });

  it("makes the next visitor wait no time at all, for ten seconds", async () => {
    const { cache, finds } = cacheReading(silent);
    const first = readThrough(cache, ROW_KEY, fromScryfall);
    await vi.advanceTimersByTimeAsync(3_000);
    await first;
    await vi.advanceTimersByTimeAsync(9_999);

    const next = vi.fn();
    void readThrough(cache, ROW_KEY, fromScryfall).then(next);
    await vi.advanceTimersByTimeAsync(0);

    expect(next).toHaveBeenCalledWith({
      outcome: { kind: "filled", data: BOLT },
      dbFailed: true,
    });
    expect(finds).toHaveBeenCalledTimes(1);
  });

  it("is asked again once the ten seconds are over", async () => {
    const { cache, finds } = cacheReading(silent);
    const first = readThrough(cache, ROW_KEY, fromScryfall);
    await vi.advanceTimersByTimeAsync(3_000);
    await first;

    await vi.advanceTimersByTimeAsync(10_000);
    finds.mockResolvedValueOnce({ data: STORED_COPY, cachedAt: new Date() });

    expect(await readThrough(cache, ROW_KEY, fromScryfall)).toEqual({
      outcome: { kind: "hit", data: STORED_COPY },
      dbFailed: false,
    });
  });

  it("holds a page of many cards three seconds at most too, every card then a miss", async () => {
    const { cache } = cacheReading(silent);
    const read = vi.fn();
    void readFreshEntries(cache, [ROW_KEY, OTHER_ROW_KEY], new Date()).then(
      read
    );

    await vi.advanceTimersByTimeAsync(3_000);

    expect(read).toHaveBeenCalledWith(new Map());
  });
});
