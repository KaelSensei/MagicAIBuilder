/** Runs the password change store contract against the in-memory fake. */
import { describe, it } from "vitest";
import {
  aSessionAccount,
  inMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { inMemoryPasswordChangeStore } from "./in-memory-password-change-store";
import { PASSWORD_CHANGE_STORE_CONTRACT_CASES } from "./password-change-store-contract";

describe("in-memory password change store, contract", () => {
  it.each(PASSWORD_CHANGE_STORE_CONTRACT_CASES)("$name", async ({ run }) => {
    const registry = inMemorySessionStore();
    const changes = inMemoryPasswordChangeStore(registry);
    let accounts = 0;
    await run({
      changes,
      sessions: registry.store,
      log: registry.eventLog,
      seedAccount: async (hash) => {
        accounts += 1;
        const id = `user-${accounts}`;
        registry.addAccount(aSessionAccount(id));
        changes.setHash(id, hash);
        return id;
      },
      hashOf: async (userId) => changes.hashOf(userId),
    });
  });
});
