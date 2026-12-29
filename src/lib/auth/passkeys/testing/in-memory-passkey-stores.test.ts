/** Runs the contracts of the passkey and challenge stores against their fakes. */
import { describe, it } from "vitest";
import {
  aSessionAccount,
  inMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { CHALLENGE_STORE_CONTRACT_CASES } from "./challenge-store-contract";
import { inMemoryChallengeStore } from "./in-memory-challenge-store";
import { inMemoryPasskeyStore } from "./in-memory-passkey-store";
import { PASSKEY_STORE_CONTRACT_CASES } from "./passkey-store-contract";

describe("in-memory passkey store, contract", () => {
  it.each(PASSKEY_STORE_CONTRACT_CASES)("$name", async ({ run }) => {
    const registry = inMemorySessionStore();
    const passkeys = inMemoryPasskeyStore(registry);
    let accounts = 0;
    await run({
      passkeys,
      sessions: registry.store,
      log: registry.eventLog,
      seedAccount: async (others) => {
        accounts += 1;
        const id = `user-${accounts}`;
        registry.addAccount(aSessionAccount(id));
        passkeys.setAccount(id, others);
        return id;
      },
    });
  });
});

describe("in-memory challenge store, contract", () => {
  it.each(CHALLENGE_STORE_CONTRACT_CASES)("$name", ({ run }) =>
    run({
      challenges: inMemoryChallengeStore(),
      seedAccount: async () => "user-1",
    })
  );
});
