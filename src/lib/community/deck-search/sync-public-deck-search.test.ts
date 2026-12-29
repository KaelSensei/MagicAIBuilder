/** Keeping the search rows in step with the decks (I-75 requirements 6.1 and 8.5). */
import { describe, expect, it } from "vitest";
import { syncPublicDeckSearch } from "./sync-public-deck-search";
import { deckForSearch } from "./testing/deck-for-search";
import {
  inMemoryPublicDeckSearchStore,
  recordingWrites,
} from "./testing/in-memory-public-deck-search-store";

const FIRST_DAY = new Date("2026-12-29T09:00:00.000Z");
const LATER = new Date("2027-01-15T09:00:00.000Z");

describe("syncing the search rows of decks", () => {
  it("lists a deck its owner makes public", async () => {
    const store = inMemoryPublicDeckSearchStore([deckForSearch()]);

    await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);

    expect(store.rows.get("deck-1")).toMatchObject({
      name: "Counters",
      listedAt: FIRST_DAY,
    });
  });

  it.each([
    ["makes private", { isPublic: false }],
    ["takes out of search", { listedInSearch: false }],
  ])("drops the row of a deck its owner %s", async (_what, change) => {
    const store = inMemoryPublicDeckSearchStore([deckForSearch()]);
    await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);

    store.decks.set("deck-1", deckForSearch(change));
    await syncPublicDeckSearch(store, ["deck-1"], LATER);

    expect(store.rows.size).toBe(0);
  });

  it("drops the row of a deck that is gone", async () => {
    const store = inMemoryPublicDeckSearchStore([deckForSearch()]);
    await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);

    store.decks.clear();
    await syncPublicDeckSearch(store, ["deck-1"], LATER);

    expect(store.rows.size).toBe(0);
  });

  it("follows an edit, and keeps the day the deck was listed", async () => {
    const store = inMemoryPublicDeckSearchStore([deckForSearch()]);
    await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);

    store.decks.set("deck-1", deckForSearch({ name: "Infect" }));
    await syncPublicDeckSearch(store, ["deck-1"], LATER);

    expect(store.rows.get("deck-1")).toMatchObject({
      name: "Infect",
      listedAt: FIRST_DAY,
    });
  });

  it("gives a deck that comes back a new listing day", async () => {
    const store = inMemoryPublicDeckSearchStore([deckForSearch()]);
    await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);
    store.decks.set("deck-1", deckForSearch({ isPublic: false }));
    await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);

    store.decks.set("deck-1", deckForSearch());
    await syncPublicDeckSearch(store, ["deck-1"], LATER);

    expect(store.rows.get("deck-1")?.listedAt).toEqual(LATER);
  });

  it("leaves the rows of the other decks alone", async () => {
    const other = deckForSearch({ id: "deck-2" });
    const store = inMemoryPublicDeckSearchStore([deckForSearch(), other]);
    await syncPublicDeckSearch(store, ["deck-1", "deck-2"], FIRST_DAY);

    store.decks.set("deck-1", deckForSearch({ isPublic: false }));
    await syncPublicDeckSearch(store, ["deck-1"], LATER);

    expect([...store.rows.keys()]).toEqual(["deck-2"]);
  });

  it.each([
    ["listed", {}, "save"],
    ["private", { isPublic: false }, "remove"],
  ])(
    "sends one write for a %s deck, as every save waits for it",
    async (_what, change, write) => {
      const store = recordingWrites(
        inMemoryPublicDeckSearchStore([deckForSearch(change)])
      );

      await syncPublicDeckSearch(store, ["deck-1"], FIRST_DAY);

      expect(store.writes).toEqual([[write, ["deck-1"]]]);
    }
  );

  // Requirement 6.1: a row that cannot be removed must fail the write that made the deck private.
  it("rejects when the store fails, so that the deck's own write is undone", async () => {
    const store = inMemoryPublicDeckSearchStore([
      deckForSearch({ isPublic: false }),
    ]);
    const failing = {
      ...store,
      remove: () => Promise.reject(new Error("connection lost")),
    };

    await expect(
      syncPublicDeckSearch(failing, ["deck-1"], FIRST_DAY)
    ).rejects.toThrow("connection lost");
  });
});
