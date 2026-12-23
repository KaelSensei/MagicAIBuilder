/** Runs the saved-game contract against the in-memory fake, so tests may rely on it. */
import { describe, expect, it } from "vitest";
import { inMemorySavedGameStore } from "./in-memory-saved-game-store";
import { SAVED_GAME_STORE_CONTRACT_CASES } from "./saved-game-store-contract";

describe("in-memory saved-game store", () => {
  for (const contractCase of SAVED_GAME_STORE_CONTRACT_CASES) {
    it(contractCase.name, () => {
      const store = inMemorySavedGameStore();
      expect(() =>
        contractCase.run({ store, refuseWrites: store.refuseWrites })
      ).not.toThrow();
    });
  }
});
