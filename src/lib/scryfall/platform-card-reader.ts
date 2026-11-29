/**
 * Where the platform lookup (I-50 slice 1) reads printings from: the shared
 * card cache first, then Scryfall's `/cards/collection` for the misses.
 *
 * Every id is read through `CARD_CACHE`, the cache `/api/cache/cards` fills,
 * so a printing stored in the last 24 hours costs no Scryfall request (spec
 * I-50 requirement 2.2, "the existing card cache"). The misses are asked in
 * batches of at most 75 ids, one request after another in the runtime's
 * Scryfall queue, with the ids in the request body. Each answer is read as
 * untrusted: an entry that is not a card carrying one of the asked ids is
 * skipped, and the cards left are stored as the server's own copies.
 *
 * @module scryfall/platform-card-reader
 */
import "server-only";
import { forEachSequential } from "@/lib/async/sequential";
import { isRecord } from "@/lib/guards";
import { logger } from "@/lib/logger";
import type { PlatformCardReader } from "./card-platform-lookup";
import { getCardCollection } from "./client";
import { isScryfallCard } from "./guards";
import {
  CARD_CACHE,
  readFreshEntries,
  storeServerCopies,
  type SharedCache,
} from "./shared-cache";
import { cardCacheRowKey } from "./shared-cache-keys";
import type { ScryfallCard } from "./types";

/**
 * Most identifiers one `/cards/collection` request may carry, the limit
 * `getCardCollection` documents (https://scryfall.com/docs/api/cards/collection,
 * read 2026-11-10 for spec I-57).
 */
export const COLLECTION_BATCH_SIZE = 75;

const LOG_CONTEXT = "Platform card reader";

/** What the card reader reads through. */
export interface CardCacheSource {
  /** The shared card cache: `CARD_CACHE` in production. */
  readonly cache: SharedCache;
  /**
   * One `/cards/collection` request for at most 75 ids: `getCardCollection`
   * in production. Its answer is checked before use, so it is `unknown`.
   */
  readonly fetchCollection: (ids: readonly string[]) => Promise<unknown>;
  /** The clock the cache's 24-hour TTL is measured on. */
  readonly now: () => Date;
}

/**
 * A card reader that serves stored printings and fetches only the misses.
 *
 * A collection request that fails is logged, and its ids are read as not
 * found; the other batches still run.
 *
 * @param source - the cache, Scryfall's collection request and the clock
 */
export function cardsThroughCardCache(
  source: CardCacheSource
): PlatformCardReader {
  return {
    read: async (ids) => {
      const now = source.now();
      const stored = await storedCards(source.cache, ids, now);
      const fetched = await fetchMisses(
        source,
        ids.filter((id) => !stored.has(id))
      );
      await storeServerCopies(
        source.cache,
        fetched.map((card) => ({
          rowKey: cardCacheRowKey(card.id),
          value: card,
        })),
        now
      );
      return { kind: "read", cards: [...stored.values(), ...fetched] };
    },
  };
}

/** The reader `GET /api/cards/platform` uses. */
export const platformCardsFromCache: PlatformCardReader = cardsThroughCardCache(
  {
    cache: CARD_CACHE,
    fetchCollection: (ids) => getCardCollection(ids.map((id) => ({ id }))),
    now: () => new Date(),
  }
);

async function storedCards(
  cache: SharedCache,
  ids: readonly string[],
  now: Date
): Promise<ReadonlyMap<string, ScryfallCard>> {
  const entries = await readFreshEntries(cache, ids.map(cardCacheRowKey), now);
  const cards = new Map<string, ScryfallCard>();
  for (const id of ids) {
    const data = entries.get(cardCacheRowKey(id));
    if (isScryfallCard(data) && data.id === id) cards.set(id, data);
  }
  return cards;
}

async function fetchMisses(
  source: CardCacheSource,
  ids: readonly string[]
): Promise<readonly ScryfallCard[]> {
  const asked = new Set(ids);
  const found: ScryfallCard[] = [];
  await forEachSequential(batchesOf(ids), async (batch) => {
    const answer = await askCollection(source, batch);
    found.push(...cardsIn(answer, asked));
  });
  return found;
}

async function askCollection(
  source: CardCacheSource,
  batch: readonly string[]
): Promise<unknown> {
  try {
    return await source.fetchCollection(batch);
  } catch (error) {
    logger.warn("Scryfall collection request failed", LOG_CONTEXT, error);
    return null;
  }
}

/** The cards of a collection answer that carry one of the asked ids. */
function cardsIn(answer: unknown, asked: ReadonlySet<string>): ScryfallCard[] {
  if (!isRecord(answer) || !Array.isArray(answer.data)) return [];
  return answer.data.filter(
    (entry: unknown): entry is ScryfallCard =>
      isScryfallCard(entry) && asked.has(entry.id)
  );
}

function batchesOf(ids: readonly string[]): readonly (readonly string[])[] {
  return Array.from(
    { length: Math.ceil(ids.length / COLLECTION_BATCH_SIZE) },
    (_, index) =>
      ids.slice(
        index * COLLECTION_BATCH_SIZE,
        (index + 1) * COLLECTION_BATCH_SIZE
      )
  );
}
