/** Runs the deck project store contract against the in-memory fake. */
import { describe, it } from "vitest";
import { DECK_PROJECT_STORE_CASES } from "./deck-project-store-contract";
import { inMemoryDeckProjectStore } from "./in-memory-deck-project-store";

describe("in-memory deck project store, contract", () => {
  it.each(DECK_PROJECT_STORE_CASES)("$name", async ({ run }) => {
    const { store, deleteAccount, deleteDeck } = inMemoryDeckProjectStore();
    let seeded = 0;
    const next = (kind: string) => {
      seeded += 1;
      return `${kind}-${seeded}`;
    };
    await run({
      store,
      seedAccount: async () => next("user"),
      deleteAccount: async (userId) => deleteAccount(userId),
      seedDeck: async () => next("deck"),
      deleteDeck: async (deckId) => deleteDeck(deckId),
    });
  });
});
