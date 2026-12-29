/** Runs the wanted item store contract against the in-memory fake. */
import { describe, it } from "vitest";
import { inMemoryWantedItemStore } from "./in-memory-wanted-item-store";
import { WANTED_ITEM_STORE_CASES } from "./wanted-item-store-contract";

describe("in-memory wanted item store, contract", () => {
  it.each(WANTED_ITEM_STORE_CASES)("$name", async ({ run }) => {
    const { store, deleteAccount } = inMemoryWantedItemStore();
    let accounts = 0;
    await run({
      store,
      seedAccount: async () => {
        accounts += 1;
        return `user-${accounts}`;
      },
      deleteAccount: async (userId) => deleteAccount(userId),
    });
  });
});
