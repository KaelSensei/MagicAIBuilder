// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasNewPasswordLength } from "@/lib/auth/password-policy";
import { commonPasswords } from "./common-passwords";
import file from "./common-passwords.json";
import { LEAKED_PASSWORDS_CONTRACT_CASES } from "./testing/leaked-passwords-contract";

const listed = file.passwords.split("\n");

describe("the list of common passwords, contract", () => {
  it.each(LEAKED_PASSWORDS_CONTRACT_CASES)("$name", ({ run }) =>
    run(commonPasswords)
  );
});

describe("the list of common passwords", () => {
  // I-61 requirement 5.3.
  it("holds the 10,000 most common, short ones included", async () => {
    expect(listed.length).toBeGreaterThanOrEqual(10_000);
    expect(new Set(listed).size).toBe(listed.length);
    for (const common of ["123456", "password", "qwerty", "iloveyou"]) {
      expect(await commonPasswords.includes(common)).toBe(true);
    }
  });

  it("holds thousands that sign-up's length rule would let through", () => {
    expect(listed.filter(hasNewPasswordLength).length).toBeGreaterThan(30_000);
  });

  it("holds none of the passwords the browser suite signs in with", async () => {
    for (const password of [
      "a-long-test-password",
      "another-long-test-password",
      "playwright-session-password",
      "offline-next-player-password",
    ]) {
      expect(await commonPasswords.includes(password)).toBe(false);
    }
  });
});
