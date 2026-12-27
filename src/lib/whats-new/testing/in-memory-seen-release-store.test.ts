/** Runs the seen release store contract against the in-memory fake. */
import { describe, it } from "vitest";
import { inMemorySeenReleaseStore } from "./in-memory-seen-release-store";
import { SEEN_RELEASE_STORE_CASES } from "./seen-release-store-contract";

describe("in-memory seen release store, contract", () => {
  it.each(SEEN_RELEASE_STORE_CASES)("$name", async ({ run }) => {
    const { store, deleteAccount } = inMemorySeenReleaseStore();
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
