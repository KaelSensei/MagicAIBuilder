// @vitest-environment node
/** The builds of a page of the deck list: which decks are read for them, and what is said (I-55 6.5). */
import { describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween } from "./build-rows";
import type { DeckWithBuilds } from "./deck-build-store";
import { listedBuilds } from "./listed-builds";
import { mainFingerprint } from "./main-fingerprint";
import { inMemoryDeckBuildStore } from "./testing/in-memory-deck-build-store";

const OWNER = "player-1";
const FOREST = newDeckCard("Forest", { quantity: 6 });
const STUDY = newDeckCard("Rhystic Study", { isGameChanger: true });
const ROWS = [FOREST, STUDY].map((card, index) => ({
  notes: null,
  ...card,
  id: `row-${index}`,
  deckId: "deck-1",
}));

function aDeck() {
  return inMemoryDeckBuildStore({
    userId: OWNER,
    deckId: "deck-1",
    name: "Elves",
    format: "commander",
    version: 0,
    cards: ROWS,
  }).store;
}

describe("the builds of a page of decks", () => {
  it("are counted with the range of their estimates", async () => {
    const store = aDeck();
    await store.create(
      { userId: OWNER, deckId: "deck-1" },
      {
        details: {
          name: "Table B2",
          description: null,
          targetBracket: 2,
          manualBracket: null,
        },
        changes: changesBetween(
          ROWS.map(buildCardOf),
          [FOREST].map(buildCardOf)
        ),
        mainFingerprint: mainFingerprint(ROWS),
      }
    );

    expect(await listedBuilds(OWNER, ["deck-1", "deck-2"], store)).toEqual(
      new Map([["deck-1", { count: 2, brackets: { lowest: 1, highest: 3 } }]])
    );
  });

  it("read no card of a deck without a build", async () => {
    const asked: string[] = [];
    const store = aDeck();

    const found = await listedBuilds(OWNER, ["deck-1"], {
      ...store,
      readWhole: async (userId, ids) => {
        asked.push(...ids);
        return store.readWhole(userId, ids);
      },
    });

    expect(found.size).toBe(0);
    expect(asked).toEqual([]);
  });

  it("are read for every deck that has some, a few decks at a time", async () => {
    const ids = Array.from({ length: 12 }, (_, index) => `deck-${index}`);
    const sizes: number[] = [];
    const whole = (deckId: string): DeckWithBuilds => ({
      deckId,
      main: {
        name: deckId,
        format: "commander",
        version: 0,
        targetBracket: 3,
        manualBracket: null,
        cards: ROWS,
      },
      builds: [],
    });

    const found = await listedBuilds(OWNER, ids, {
      decksWithBuilds: async () => ids,
      readWhole: async (_userId, some) => {
        sizes.push(some.length);
        return some.map(whole);
      },
    });

    expect([...found.keys()]).toEqual(ids);
    expect(sizes).toEqual([5, 5, 2]);
  });
});
