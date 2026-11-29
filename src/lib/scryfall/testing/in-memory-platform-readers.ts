/**
 * Hand-written in-memory fakes of the platform lookup's two ports (ADR 0005),
 * for tests of the lookup and of the route's answer. Each fake holds a fixed
 * list and records what it was asked, so a test can check how often and for
 * what the lookup read. Both pass `platform-reader-contract.ts`.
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
} from "@/lib/scryfall/card-platform-lookup";

/** A card reader that holds `cards`, and the id lists it was asked for. */
export interface InMemoryPlatformCards extends PlatformCardReader {
  readonly asked: readonly (readonly string[])[];
}

/** A set reader that holds `sets`, and the code lists it was asked for. */
export interface InMemoryPlatformSets extends PlatformSetReader {
  readonly asked: readonly (readonly string[])[];
}

/**
 * @param cards - the printings the reader holds
 * @returns a reader that answers each id it holds a printing for
 */
export function inMemoryPlatformCards(
  cards: readonly PlatformCardSource[]
): InMemoryPlatformCards {
  const asked: (readonly string[])[] = [];
  const byId = new Map(cards.map((card) => [card.id, card]));
  return {
    asked,
    read: async (ids) => {
      asked.push(ids);
      return { kind: "read", cards: heldOf(ids, byId) };
    },
  };
}

/**
 * @param sets - the sets the reader holds
 * @returns a reader that answers each code it holds a set for
 */
export function inMemoryPlatformSets(
  sets: readonly PlatformSetSource[]
): InMemoryPlatformSets {
  const asked: (readonly string[])[] = [];
  const byCode = new Map(sets.map((set) => [set.code, set]));
  return {
    asked,
    read: async (codes) => {
      asked.push(codes);
      const held = heldOf(codes, byCode);
      return {
        kind: "read",
        sets: new Map(held.map((set) => [set.code, set])),
      };
    },
  };
}

function heldOf<T>(keys: readonly string[], held: ReadonlyMap<string, T>): T[] {
  return keys.flatMap((key) => {
    const value = held.get(key);
    return value === undefined ? [] : [value];
  });
}
