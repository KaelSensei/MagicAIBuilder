/**
 * The shared contracts of the platform lookup's two ports (ADR 0005: one
 * suite per owned port, run against the fake and the real adapter). Callers:
 * `in-memory-platform-readers.test.ts`, `../platform-card-reader.test.ts` and
 * `../platform-set-reader.test.ts`.
 *
 * Each case gets fresh readers from a factory: one that holds the given cards
 * or sets, or one that Scryfall refuses for its rate limit. What the real
 * adapters do on top (the card cache, the batches of 75, the 24-hour sets
 * list) stays in their own suites, since the fakes have no counterpart.
 *
 * @module scryfall/testing/platform-reader-contract
 */
import { expect } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type {
  PlatformCardSource,
  PlatformSetSource,
} from "@/lib/scryfall/card-platform";
import type {
  PlatformCardReader,
  PlatformCardsRead,
  PlatformSetReader,
  PlatformSetsRead,
} from "@/lib/scryfall/card-platform-lookup";

/** How a contract case gets a fresh reader. */
export interface ReaderFactory<Held, Reader> {
  /** A reader whose source holds `held`. */
  readonly holding: (held: readonly Held[]) => Reader;
  /** A reader whose source Scryfall refuses for `retryAfterMs` more. */
  readonly blockedFor: (retryAfterMs: number) => Reader;
}

/** One expectation of a contract, run on fresh readers. */
export interface ReaderContractCase<Held, Reader> {
  /** The test name each caller registers the case under. */
  readonly name: string;
  /** Builds the readers it needs, exercises them and asserts. */
  readonly run: (factory: ReaderFactory<Held, Reader>) => Promise<void>;
}

/**
 * @returns the printings a card read found
 * @throws when the read ended blocked, so the calling test fails on it
 */
export function foundCards(
  read: PlatformCardsRead
): readonly PlatformCardSource[] {
  if (read.kind !== "read") throw new Error(`the card read ended ${read.kind}`);
  return read.cards;
}

/**
 * @returns the sets a set read found, by code
 * @throws when the read ended blocked, so the calling test fails on it
 */
export function foundSets(
  read: PlatformSetsRead
): ReadonlyMap<string, PlatformSetSource> {
  if (read.kind !== "read") throw new Error(`the set read ended ${read.kind}`);
  return read.sets;
}

const BOLT = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000b017",
  name: "Lightning Bolt",
  set: "m10",
});
const OPT = aScryfallCard({
  id: "00000000-0000-4000-8000-0000000000e7",
  name: "Opt",
  set: "dom",
});
/** A well-formed id that no case holds a card for. */
const UNHELD_ID = "00000000-0000-4000-8000-000000000404";

const DOMINARIA: PlatformSetSource = {
  code: "dom",
  arena_code: "dar",
  mtgo_code: "dar",
};
const MAGIC_2010: PlatformSetSource = {
  code: "m10",
  arena_code: null,
  mtgo_code: "m10",
};

/** How long the blocked cases say Scryfall refuses requests. */
const BLOCK_MS = 20_000;

/** The cases every `PlatformCardReader` must pass. */
export const PLATFORM_CARD_READER_CONTRACT: readonly ReaderContractCase<
  ScryfallCard,
  PlatformCardReader
>[] = [
  {
    name: "returns each printing it holds, under its Scryfall id",
    run: async ({ holding }) => {
      const cards = foundCards(
        await holding([BOLT, OPT]).read([BOLT.id, OPT.id])
      );
      const byId = (a: string, b: string): number => a.localeCompare(b);
      expect(cards.map((card) => card.id).sort(byId)).toEqual(
        [BOLT.id, OPT.id].sort(byId)
      );
      expect(cards.find((card) => card.id === OPT.id)?.set).toBe("dom");
    },
  },
  {
    name: "leaves out an id it holds no printing for",
    run: async ({ holding }) => {
      const cards = foundCards(
        await holding([BOLT]).read([BOLT.id, UNHELD_ID])
      );
      expect(cards.map((card) => card.id)).toEqual([BOLT.id]);
    },
  },
  {
    name: "answers blocked, with the wait, while Scryfall refuses requests",
    run: async ({ blockedFor }) => {
      expect(await blockedFor(BLOCK_MS).read([BOLT.id])).toEqual({
        kind: "blocked",
        retryAfterMs: BLOCK_MS,
      });
    },
  },
];

/** The cases every `PlatformSetReader` must pass. */
export const PLATFORM_SET_READER_CONTRACT: readonly ReaderContractCase<
  PlatformSetSource,
  PlatformSetReader
>[] = [
  {
    name: "returns the Arena and MTGO codes of each set asked for",
    run: async ({ holding }) => {
      const sets = foundSets(
        await holding([DOMINARIA, MAGIC_2010]).read(["dom", "m10"])
      );
      expect(sets.get("dom")).toMatchObject({
        arena_code: "dar",
        mtgo_code: "dar",
      });
      expect(sets.get("m10")).toMatchObject({
        arena_code: null,
        mtgo_code: "m10",
      });
    },
  },
  {
    name: "leaves out a code it holds no set for",
    run: async ({ holding }) => {
      const sets = foundSets(await holding([DOMINARIA]).read(["dom", "zzz"]));
      expect([...sets.keys()]).toEqual(["dom"]);
    },
  },
  {
    name: "answers blocked, with the wait, while Scryfall refuses requests",
    run: async ({ blockedFor }) => {
      expect(await blockedFor(BLOCK_MS).read(["dom"])).toEqual({
        kind: "blocked",
        retryAfterMs: BLOCK_MS,
      });
    },
  },
];
