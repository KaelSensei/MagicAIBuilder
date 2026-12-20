import { getRounds } from "bcryptjs";
import { describe, expect, it } from "vitest";
import { DUMMY_PASSWORD_HASH, PASSWORD_HASH_COST } from "./password-hash";

describe("the dummy password hash", () => {
  it("has the cost sign-up uses", () => {
    expect(getRounds(DUMMY_PASSWORD_HASH)).toBe(PASSWORD_HASH_COST);
  });

  // bcryptjs answers at once, without hashing, when the stored hash does not
  // have 60 characters. A truncated constant would bring the time gap back.
  it("is a complete bcrypt hash, so comparing against it does the full work", () => {
    expect(DUMMY_PASSWORD_HASH).toMatch(/^\$2b\$\d{2}\$[./A-Za-z0-9]{53}$/);
  });
});
