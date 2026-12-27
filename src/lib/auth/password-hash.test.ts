/**
 * The real hasher: the port's contract, then what only this adapter promises
 * about its algorithms, their cost and the bcrypt hashes it inherited.
 */
import { getRounds, hash as bcryptHash } from "bcryptjs";
import { describe, expect, it } from "vitest";
import {
  DUMMY_ARGON2_HASH,
  DUMMY_BCRYPT_HASH,
  LEGACY_BCRYPT_COST,
  passwordHasher,
} from "./password-hash";
import { PASSWORD_HASHER_CONTRACT_CASES } from "./testing/password-hasher-contract";

/** Cheap on purpose: the cost of a legacy hash does not change what it matches. */
const legacyHash = (password: string) => bcryptHash(password, 4);

/** The algorithm, version and cost a hash names, without its salt and digest. */
const settingsOf = (argon2Hash: string) =>
  argon2Hash.split("$").slice(0, 4).join("$");

/** OWASP's minimum of 19 MiB, 2 iterations and 1 thread (I-61 requirement 5.5). */
const OWASP_MINIMUM = "$argon2id$v=19$m=19456,t=2,p=1";

describe("password hasher, contract", () => {
  it.each(PASSWORD_HASHER_CONTRACT_CASES)("$name", ({ run }) =>
    run({ hasher: passwordHasher, outdatedHash: legacyHash })
  );
});

describe("a new hash", () => {
  it("is Argon2id at OWASP's minimum cost", async () => {
    expect(settingsOf(await passwordHasher.hash("a password"))).toBe(
      OWASP_MINIMUM
    );
  });
});

// An account without a hash of one algorithm is checked against its dummy. A
// dummy of another cost, or one a library refuses to read, would answer in
// another time than a real hash.
describe("the dummy hashes", () => {
  it("cost what the hashes of accounts cost", () => {
    expect(settingsOf(DUMMY_ARGON2_HASH)).toBe(OWASP_MINIMUM);
    expect(getRounds(DUMMY_BCRYPT_HASH)).toBe(LEGACY_BCRYPT_COST);
  });

  // bcryptjs answers at once, without hashing, when the stored hash does not
  // have 60 characters.
  it("are complete, so comparing against them does the full work", () => {
    expect(DUMMY_ARGON2_HASH).toMatch(
      /\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/
    );
    expect(DUMMY_BCRYPT_HASH).toMatch(/^\$2b\$\d{2}\$[./A-Za-z0-9]{53}$/);
  });
});

describe("a stored hash of another kind", () => {
  it.each(["", "plain text", "$argon2i$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA"])(
    "matches nothing: %j",
    async (stored) => {
      expect(await passwordHasher.matches(stored, stored)).toBe(false);
    }
  );

  it("is replaced when it is Argon2id of an older cost", () => {
    const older = DUMMY_ARGON2_HASH.replace("t=2", "t=1");
    expect(passwordHasher.shouldReplace(older, "a password")).toBe(true);
  });
});

// Sign-up accepted 128 characters while bcrypt read 72 bytes of them. Such an
// account must not be locked to whatever was typed after the 72nd byte.
describe("a bcrypt hash of a long password", () => {
  it("still opens the account with what bcrypt read", async () => {
    const stored = await legacyHash(`${"a".repeat(72)}the rest`);
    expect(
      await passwordHasher.matches(`${"a".repeat(72)}the rest`, stored)
    ).toBe(true);
  });

  it.each([
    ["71 bytes", "a".repeat(71), true],
    ["72 bytes", "a".repeat(72), false],
    ["36 characters of 2 bytes", "é".repeat(36), false],
    ["35 characters of 2 bytes", "é".repeat(35), true],
  ])(
    "is replaced only when it covers the whole password: %s",
    async (_length, password, replaced) => {
      const stored = await legacyHash(password);
      expect(passwordHasher.shouldReplace(stored, password)).toBe(replaced);
    }
  );
});
