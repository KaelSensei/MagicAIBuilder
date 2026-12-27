import { describe, it } from "vitest";
import { fakePasswordHasher, outdatedFakeHash } from "./fake-password-hasher";
import { PASSWORD_HASHER_CONTRACT_CASES } from "./password-hasher-contract";

describe("fake password hasher, contract", () => {
  it.each(PASSWORD_HASHER_CONTRACT_CASES)("$name", ({ run }) =>
    run({ hasher: fakePasswordHasher(), outdatedHash: outdatedFakeHash })
  );
});
