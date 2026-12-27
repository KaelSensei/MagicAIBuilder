/**
 * Runs the change set contract on the in-memory fake, so the use case tests can rely on it.
 */
import { describe } from "vitest";
import {
  describeChangeSetStoreContract,
  type SeedRow,
} from "./testing/change-set-store-contract";
import { inMemoryChangeSetStore } from "./testing/in-memory-change-set-store";
import { aReviewedDeck } from "./testing/a-reviewed-deck";

function seed(cards: readonly SeedRow[]) {
  const deck = aReviewedDeck(cards);
  const store = inMemoryChangeSetStore(deck);
  return Promise.resolve({
    store,
    deckId: deck.id,
    snapshots: () =>
      Promise.resolve(
        store
          .snapshots()
          .map(({ id, name, cards: cardList }) => ({ id, name, cardList }))
      ),
  });
}

describe("in-memory change set store", () => {
  describeChangeSetStoreContract(seed);
});
