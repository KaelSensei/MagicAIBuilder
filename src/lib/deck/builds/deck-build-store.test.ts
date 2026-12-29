// @vitest-environment node
/** The deck build contract on the in-memory store the other tests use. */
import { describe } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { describeDeckBuildStoreContract } from "./testing/deck-build-store-contract";
import { inMemoryDeckBuildStore } from "./testing/in-memory-deck-build-store";

const deck = { userId: "player-1", deckId: "deck-1" };
const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((card, index) => ({
    notes: null,
    ...card,
    id: `row-${index}`,
    deckId: deck.deckId,
  }));

describe("in-memory deck build store", () => {
  describeDeckBuildStoreContract(async (cards) => {
    const { store, setCards, addSnapshot, readDeck } = inMemoryDeckBuildStore({
      ...deck,
      name: "Contract",
      format: "commander",
      cards: stored(cards),
    });
    return {
      store,
      deck,
      setCards: async (rows) => setCards(stored(rows)),
      readDeck: async () => readDeck(),
      addSnapshot: async (rows) => addSnapshot(rows),
    };
  });
});
