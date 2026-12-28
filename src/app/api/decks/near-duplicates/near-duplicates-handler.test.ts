// @vitest-environment node
/**
 * `GET /api/decks/near-duplicates` (I-55 2.4): the pairs of the player's own decks that are nearly
 * the same, looked for when they ask.
 *
 * Sociable: the real handler, use case and rule, on decks in memory. The Prisma adapter has the
 * same contract, run on PostgreSQL.
 */
import { beforeEach, expect, it } from "vitest";
import { MAX_DECKS_COMPARED } from "@/lib/deck/builds/find-near-duplicates";
import type { MainDeckRow } from "@/lib/deck/builds/near-duplicates";
import {
  inMemoryComparedDecks,
  type HeldComparedDeck,
  type InMemoryComparedDecks,
} from "@/lib/deck/builds/testing/in-memory-compared-decks";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { findNearDuplicatesRoute } from "./near-duplicates-handler";

const PLAYER = "player-1";
const ATRAXA = "Atraxa, Praetors' Voice";

const cards = (prefix: string, count: number): readonly MainDeckRow[] =>
  Array.from({ length: count }, (_, i) => newDeckCard(`${prefix} ${i}`));

const aDeck = (
  id: string,
  rows: readonly MainDeckRow[],
  other: { userId?: string; commander?: string } = {}
): HeldComparedDeck => ({
  userId: other.userId ?? PLAYER,
  id,
  name: `Deck ${id}`,
  format: "commander",
  rows: [
    newDeckCard(other.commander ?? ATRAXA, { isCommander: true }),
    ...rows,
  ],
});

let held: InMemoryComparedDecks;
let isAllowed: boolean;
beforeEach(() => {
  held = inMemoryComparedDecks([]);
  isAllowed = true;
});

const find = () =>
  findNearDuplicatesRoute({
    decks: held.decks,
    requireAuth: async () => ({
      session: {
        user: {
          id: PLAYER,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          onboardingDone: true,
        },
      },
    }),
    budget: async () =>
      isAllowed
        ? ({ allowed: true, retryAfterMs: 0 } as const)
        : ({ allowed: false, retryAfterMs: 5_000 } as const),
  })();

it("names each pair with its share, and reads no other player's deck", async () => {
  const shop = [...cards("Shared", 9), ...cards("Shop", 1)];
  held = inMemoryComparedDecks([
    aDeck("table", cards("Shared", 10)),
    aDeck("theirs", cards("Shared", 10), { userId: "player-2" }),
    aDeck("shop", [...shop, newDeckCard("Opt", { zone: "sideboard" })]),
    aDeck("krenko", cards("Shared", 10), { commander: "Krenko, Mob Boss" }),
  ]);

  const response = await find();

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.json()).toEqual({
    pairs: [
      {
        decks: [
          { id: "table", name: "Deck table" },
          { id: "shop", name: "Deck shop" },
        ],
        percent: 90,
        sharedCopies: 9,
        largerSize: 10,
      },
    ],
    pairCount: 1,
    decksCompared: null,
  });
  expect(held.cardsAskedFor).toEqual(["table", "shop"]);
});

it.each([
  ["no deck", []],
  ["one deck", [aDeck("table", cards("Shared", 10))]],
  [
    "decks of different commanders",
    [
      aDeck("table", cards("Shared", 10)),
      aDeck("krenko", cards("Shared", 10), { commander: "Krenko, Mob Boss" }),
    ],
  ],
])("finds nothing with %s, and reads no card", async (_what, decks) => {
  held = inMemoryComparedDecks(decks);

  expect(await (await find()).json()).toMatchObject({
    pairs: [],
    pairCount: 0,
  });
  expect(held.cardsAskedFor).toEqual([]);
});

it("answers the 50 closest pairs, and how many there are", async () => {
  // 11 decks alike make 55 pairs; the last one is the farthest from the ten others.
  const same = Array.from({ length: 10 }, (_, i) =>
    aDeck(`same-${i}`, cards("Shared", 10))
  );
  const far = aDeck("far", [...cards("Shared", 8), ...cards("Far", 2)]);
  held = inMemoryComparedDecks([far, ...same]);

  const { pairs, pairCount } = await (await find()).json();

  expect(pairCount).toBe(55);
  expect(pairs).toHaveLength(50);
  expect(pairs[44].percent).toBe(100);
  expect(pairs[45].percent).toBe(80);
});

it("compares the 500 decks edited last, and says so when there are more", async () => {
  const library = (count: number) =>
    inMemoryComparedDecks([
      aDeck("newest", cards("Shared", 10)),
      ...Array.from({ length: count - 2 }, (_, i) =>
        aDeck(`${i}`, [], { commander: `Commander ${i}` })
      ),
      aDeck("oldest", cards("Shared", 10)),
    ]);

  held = library(MAX_DECKS_COMPARED);
  expect(await (await find()).json()).toMatchObject({
    pairCount: 1,
    decksCompared: null,
  });

  held = library(MAX_DECKS_COMPARED + 1);
  expect(await (await find()).json()).toMatchObject({
    pairCount: 0,
    decksCompared: 500,
  });
});

it("refuses a search too many, and reads nothing", async () => {
  held = inMemoryComparedDecks([
    aDeck("a", cards("Shared", 10)),
    aDeck("b", cards("Shared", 10)),
  ]);
  isAllowed = false;

  expect((await find()).status).toBe(429);
  expect(held.cardsAskedFor).toEqual([]);
});
