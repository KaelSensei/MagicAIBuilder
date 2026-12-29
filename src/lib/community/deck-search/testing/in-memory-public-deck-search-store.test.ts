/** Runs the search row store contract against its in-memory fake. */
import { describe, it } from "vitest";
import { inMemoryPublicDeckSearchStore } from "./in-memory-public-deck-search-store";
import { PUBLIC_DECK_SEARCH_STORE_CASES } from "./public-deck-search-store-contract";

describe("in-memory search row store, contract", () => {
  it.each([...PUBLIC_DECK_SEARCH_STORE_CASES])("$name", async ({ run }) => {
    const store = inMemoryPublicDeckSearchStore();
    await run({
      store,
      seedDeck: (deck) => {
        const stored = { ...deck, id: `deck-${store.decks.size + 1}` };
        store.decks.set(stored.id, stored);
        return Promise.resolve(stored);
      },
    });
  });
});
