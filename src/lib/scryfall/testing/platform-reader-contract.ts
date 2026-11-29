/**
 * The shared contracts of the platform lookup's two ports (ADR 0005: one
 * suite per owned port, run against the fake and the real adapter). Callers:
 * `in-memory-platform-readers.test.ts`, `../platform-card-reader.test.ts` and
 * `../platform-set-reader.test.ts`.
 *
 * Each case gets a fresh reader that holds the given cards or sets. What the
 * real adapters do on top (the card cache, the batches of 75, the 24-hour
 * sets list) stays in their own suites, since the fakes have no counterpart.
 *
 * @module scryfall/testing/platform-reader-contract
 */
import { expect } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PlatformSetSource } from "@/lib/scryfall/card-platform";
import type {
  PlatformCardReader,
  PlatformSetReader,
} from "@/lib/scryfall/card-platform-lookup";

/** One expectation of a contract, run on a fresh reader. */
export interface ReaderContractCase<Held, Reader> {
  /** The test name each caller registers the case under. */
  readonly name: string;
  /** Builds a reader that holds the case's data, exercises it and asserts. */
  readonly run: (
    makeReader: (held: readonly Held[]) => Reader
  ) => Promise<void>;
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

/** The cases every `PlatformCardReader` must pass. */
export const PLATFORM_CARD_READER_CONTRACT: readonly ReaderContractCase<
  ScryfallCard,
  PlatformCardReader
>[] = [
  {
    name: "returns each printing it holds, under its Scryfall id",
    run: async (makeReader) => {
      const read = await makeReader([BOLT, OPT]).read([BOLT.id, OPT.id]);
      expect(read.kind).toBe("read");
      expect(read.cards.map((card) => card.id).sort()).toEqual(
        [BOLT.id, OPT.id].sort()
      );
      expect(read.cards.find((card) => card.id === OPT.id)?.set).toBe("dom");
    },
  },
  {
    name: "leaves out an id it holds no printing for",
    run: async (makeReader) => {
      const read = await makeReader([BOLT]).read([BOLT.id, UNHELD_ID]);
      expect(read.cards.map((card) => card.id)).toEqual([BOLT.id]);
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
    run: async (makeReader) => {
      const read = await makeReader([DOMINARIA, MAGIC_2010]).read([
        "dom",
        "m10",
      ]);
      expect(read.kind).toBe("read");
      expect(read.sets.get("dom")).toMatchObject({
        arena_code: "dar",
        mtgo_code: "dar",
      });
      expect(read.sets.get("m10")).toMatchObject({
        arena_code: null,
        mtgo_code: "m10",
      });
    },
  },
  {
    name: "leaves out a code it holds no set for",
    run: async (makeReader) => {
      const read = await makeReader([DOMINARIA]).read(["dom", "zzz"]);
      expect([...read.sets.keys()]).toEqual(["dom"]);
    },
  },
];
