// @vitest-environment node
/**
 * I-50 slice 1: the platform route reads printings through the shared card
 * cache, and asks Scryfall's `/cards/collection` only for the misses, at most
 * 75 ids per request. While Scryfall refuses requests for its rate limit, the
 * read ends `blocked` with the time left.
 *
 * Sociable at the adapter boundary: the real read-through helpers of
 * `shared-cache.ts` run against an in-memory card cache table, and a
 * recording stand-in answers the collection requests.
 *
 * @module scryfall/platform-card-reader.test
 */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  inMemoryCardCache,
  type InMemorySharedCache,
} from "@/test/in-memory-shared-cache";
import { ScryfallApiError } from "./api-error";
import { cardsThroughCardCache } from "./platform-card-reader";
import { RATE_LIMIT_BLOCK_MS, ScryfallBlockedError } from "./request-queue";
import {
  foundCards,
  PLATFORM_CARD_READER_CONTRACT,
} from "./testing/platform-reader-contract";
import type { ScryfallCard } from "./types";

const NOW = new Date("2026-11-29T12:00:00.000Z");
const ONE_HOUR_MS = 60 * 60 * 1000;

/** The `n`th well-formed printing id. */
function printingId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function printings(count: number): ScryfallCard[] {
  return Array.from({ length: count }, (_, n) =>
    aScryfallCard({ id: printingId(n), name: `Card ${n}` })
  );
}

function idsOf(cards: readonly ScryfallCard[]): string[] {
  return cards.map((card) => card.id);
}

/** Scryfall's collection endpoint, and the ids of each request it answered. */
interface CollectionStandIn {
  readonly requests: (readonly string[])[];
  readonly fetchCollection: (ids: readonly string[]) => Promise<unknown>;
}

/** How the stand-in departs from a plain answer. */
interface StandInQuirks {
  /** Entries appended to every answer's `data`, as sent. */
  readonly extra?: readonly unknown[];
  /** Rejects every request from this one (0-based) on, with `error`. */
  readonly refusal?: { readonly fromRequest: number; readonly error: Error };
}

/** @param held - the printings Scryfall knows */
function collectionStandIn(
  held: readonly ScryfallCard[],
  { extra = [], refusal }: StandInQuirks = {}
): CollectionStandIn {
  const requests: (readonly string[])[] = [];
  const byId = new Map(held.map((card) => [card.id, card]));
  return {
    requests,
    fetchCollection: async (ids) => {
      requests.push(ids);
      if (refusal && requests.length > refusal.fromRequest) {
        throw refusal.error;
      }
      const found = ids.flatMap((id) => byId.get(id) ?? []);
      return { object: "list", not_found: [], data: [...found, ...extra] };
    },
  };
}

/** The queue's refusal while a 429 block runs `ms` past `NOW`. */
function queueRefusal(ms: number): ScryfallBlockedError {
  return new ScryfallBlockedError(NOW.getTime() + ms);
}

function readerOver(
  store: InMemorySharedCache,
  standIn: CollectionStandIn,
  now: Date = NOW
) {
  return cardsThroughCardCache({
    cache: store.cache,
    fetchCollection: standIn.fetchCollection,
    now: () => now,
  });
}

describe("cardsThroughCardCache", () => {
  it("asks Scryfall for 120 uncached printings in two collection requests of at most 75", async () => {
    const cards = printings(120);
    const standIn = collectionStandIn(cards);

    const read = await readerOver(inMemoryCardCache(), standIn).read(
      idsOf(cards)
    );

    expect(standIn.requests.map((ids) => ids.length)).toEqual([75, 45]);
    expect(foundCards(read)).toHaveLength(120);
  });

  it("asks Scryfall only for the printings the card cache does not hold", async () => {
    const cards = printings(120);
    const store = inMemoryCardCache();
    const standIn = collectionStandIn(cards);
    await readerOver(store, standIn).read(idsOf(cards.slice(0, 45)));

    const read = await readerOver(store, standIn).read(idsOf(cards));

    expect(standIn.requests).toEqual([
      idsOf(cards.slice(0, 45)),
      idsOf(cards.slice(45)),
    ]);
    expect(foundCards(read)).toHaveLength(120);
  });

  it("asks Scryfall again for a stored printing older than 24 hours", async () => {
    const cards = printings(2);
    const store = inMemoryCardCache();
    const standIn = collectionStandIn(cards);
    await readerOver(store, standIn).read(idsOf(cards));

    const later = new Date(NOW.getTime() + 25 * ONE_HOUR_MS);
    await readerOver(store, standIn, later).read(idsOf(cards));

    expect(standIn.requests).toHaveLength(2);
  });

  it("skips a collection entry without an id instead of failing the read", async () => {
    const cards = printings(1);
    const store = inMemoryCardCache();
    const standIn = collectionStandIn(cards, {
      extra: [{ object: "card", name: "No id" }],
    });

    const read = await readerOver(store, standIn).read(idsOf(cards));

    expect(foundCards(read).map((card) => card.id)).toEqual(idsOf(cards));
    expect(store.rows.size).toBe(1);
  });

  it("answers blocked, with the time left, when the Scryfall queue refuses a request", async () => {
    const cards = printings(1);
    const standIn = collectionStandIn(cards, {
      refusal: { fromRequest: 0, error: queueRefusal(12_000) },
    });

    const read = await readerOver(inMemoryCardCache(), standIn).read(
      idsOf(cards)
    );

    expect(read).toEqual({ kind: "blocked", retryAfterMs: 12_000 });
  });

  it("stops at the refused batch, and stores the printings it already fetched", async () => {
    const cards = printings(200);
    const store = inMemoryCardCache();
    const standIn = collectionStandIn(cards, {
      refusal: { fromRequest: 1, error: queueRefusal(12_000) },
    });

    const read = await readerOver(store, standIn).read(idsOf(cards));

    expect(read.kind).toBe("blocked");
    expect(standIn.requests).toHaveLength(2);
    expect(store.rows.size).toBe(75);
  });

  it("waits Scryfall's documented 30 seconds after Scryfall itself answers 429", async () => {
    const cards = printings(1);
    const standIn = collectionStandIn(cards, {
      refusal: {
        fromRequest: 0,
        error: new ScryfallApiError(429, "Too Many Requests"),
      },
    });

    const read = await readerOver(inMemoryCardCache(), standIn).read(
      idsOf(cards)
    );

    expect(read).toEqual({
      kind: "blocked",
      retryAfterMs: RATE_LIMIT_BLOCK_MS,
    });
  });
});

describe("cardsThroughCardCache honours the PlatformCardReader contract", () => {
  it.each(PLATFORM_CARD_READER_CONTRACT)("$name", async ({ run }) => {
    await expect(
      run({
        holding: (held) =>
          readerOver(inMemoryCardCache(), collectionStandIn(held)),
        blockedFor: (ms) =>
          readerOver(
            inMemoryCardCache(),
            collectionStandIn([], {
              refusal: { fromRequest: 0, error: queueRefusal(ms) },
            })
          ),
      })
    ).resolves.toBeUndefined();
  });
});
