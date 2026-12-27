/** Runs the session store contract against the in-memory fake. */
import { describe, it } from "vitest";
import {
  aSessionAccount,
  inMemorySessionStore,
} from "./in-memory-session-store";
import { SESSION_STORE_CONTRACT_CASES } from "./session-store-contract";

describe("in-memory session store, contract", () => {
  it.each(SESSION_STORE_CONTRACT_CASES)("$name", async ({ run }) => {
    const { store, eventLog, addAccount, deleteAccount } =
      inMemorySessionStore();
    let accounts = 0;
    await run({
      store,
      log: eventLog,
      seedAccount: async () => {
        accounts += 1;
        addAccount(aSessionAccount(`user-${accounts}`));
        return `user-${accounts}`;
      },
      deleteAccount: async (userId) => deleteAccount(userId),
    });
  });
});
