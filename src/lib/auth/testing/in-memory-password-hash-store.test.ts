import { describe, it } from "vitest";
import { inMemoryPasswordHashStore } from "./in-memory-password-hash-store";
import { PASSWORD_HASH_STORE_CONTRACT_CASES } from "./password-hash-store-contract";

describe("in-memory password hash store, contract", () => {
  it.each(PASSWORD_HASH_STORE_CONTRACT_CASES)("$name", ({ run }) =>
    run(inMemoryPasswordHashStore())
  );
});
