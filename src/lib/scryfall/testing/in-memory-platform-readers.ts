/**
 * Hand-written in-memory fakes of the platform lookup's two ports (ADR 0005),
 * for tests of the lookup and of the route's answer. Each fake holds a fixed
 * list and records what it was asked, so a test can check how often and for
 * what the lookup read. Either can stand for a source Scryfall refuses for
 * its rate limit. Both pass `platform-reader-contract.ts`.
 *
 * @module scryfall/testing/in-memory-platform-readers
 */
import type {
  PlatformCardSource,
  PlatformSetSource,
} from "@/lib/scryfall/card-platform";
import type {
  PlatformCardReader,
  PlatformSetReader,
  ScryfallBlocked,
} from "@/lib/scryfall/card-platform-lookup";

/** A card reader that holds `cards`, and the id lists it was asked for. */
export interface InMemoryPlatformCards extends PlatformCardReader {
  readonly asked: readonly (readonly string[])[];
}

/** A set reader that holds `sets`, and the code lists it was asked for. */
export interface InMemoryPlatformSets extends PlatformSetReader {
  readonly asked: readonly (readonly string[])[];
}

/** How a fake departs from answering what it holds. */
export interface InMemoryReaderOptions {
  /** Answer every read blocked, with this wait in milliseconds. */
  readonly blockedForMs?: number;
}

/**
 * @param cards - the printings the reader holds
 * @returns a reader that answers each id it holds a printing for
 */
export function inMemoryPlatformCards(
  cards: readonly PlatformCardSource[],
  options: InMemoryReaderOptions = {}
): InMemoryPlatformCards {
  const asked: (readonly string[])[] = [];
  const byId = new Map(cards.map((card) => [card.id, card]));
  return {
    asked,
    read: async (ids) => {
      asked.push(ids);
      return blockedBy(options) ?? { kind: "read", cards: heldOf(ids, byId) };
    },
  };
}

/**
 * @param sets - the sets the reader holds
 * @returns a reader that answers each code it holds a set for
 */
export function inMemoryPlatformSets(
  sets: readonly PlatformSetSource[],
  options: InMemoryReaderOptions = {}
): InMemoryPlatformSets {
  const asked: (readonly string[])[] = [];
  const byCode = new Map(sets.map((set) => [set.code, set]));
  return {
    asked,
    read: async (codes) => {
      asked.push(codes);
      const held = heldOf(codes, byCode);
      return (
        blockedBy(options) ?? {
          kind: "read",
          sets: new Map(held.map((set) => [set.code, set])),
        }
      );
    },
  };
}

function blockedBy(options: InMemoryReaderOptions): ScryfallBlocked | null {
  if (options.blockedForMs === undefined) return null;
  return { kind: "blocked", retryAfterMs: options.blockedForMs };
}

function heldOf<T>(keys: readonly string[], held: ReadonlyMap<string, T>): T[] {
  return keys.flatMap((key) => {
    const value = held.get(key);
    return value === undefined ? [] : [value];
  });
}
