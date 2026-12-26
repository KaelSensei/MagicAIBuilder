import { describe, it } from "vitest";
import { ACCOUNT_STORE_CONTRACT_CASES } from "./account-store-contract";
import { inMemoryAccountStore } from "./in-memory-account-store";

describe("in-memory account store, contract", () => {
  it.each(ACCOUNT_STORE_CONTRACT_CASES.map(({ name, run }) => ({ name, run })))(
    "$name",
    async ({ run }) => {
      await run(inMemoryAccountStore());
    }
  );
});
