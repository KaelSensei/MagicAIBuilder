/** Runs the contracts of the two-step stores against their fakes. */
import { describe, it } from "vitest";
import {
  aSessionAccount,
  inMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { inMemoryTwoStep } from "./in-memory-two-step-store";
import { PENDING_STORE_CONTRACT_CASES } from "./pending-store-contract";
import { TWO_STEP_STORE_CONTRACT_CASES } from "./two-step-store-contract";

function harness() {
  const registry = inMemorySessionStore();
  const twoStep = inMemoryTwoStep(registry);
  let accounts = 0;
  const seedHolder = async () => {
    accounts += 1;
    const account = aSessionAccount(`user-${accounts}`);
    registry.addAccount(account);
    const { id, email, name, image } = account;
    const holder = { id, email, name, image };
    twoStep.addHolder(holder);
    return holder;
  };
  return {
    store: twoStep.store,
    pending: twoStep.pending,
    sessions: registry.store,
    log: registry.eventLog,
    seedHolder,
    seedAccount: async () => (await seedHolder()).id,
  };
}

describe("in-memory two-step store, contract", () => {
  it.each(TWO_STEP_STORE_CONTRACT_CASES)("$name", ({ run }) => run(harness()));
});

describe("in-memory pending store, contract", () => {
  it.each(PENDING_STORE_CONTRACT_CASES)("$name", ({ run }) => run(harness()));
});
