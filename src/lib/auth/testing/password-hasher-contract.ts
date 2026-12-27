/**
 * What every `PasswordHasher` must do, as cases any adapter's test file runs.
 *
 * @module auth/testing/password-hasher-contract
 */
import { expect } from "vitest";
import type { PasswordHasher } from "@/lib/auth/password-hasher";

/** A hasher under test, with a hash it would no longer make. */
export interface PasswordHasherHarness {
  readonly hasher: PasswordHasher;
  /** A hash of `password` made in an older way. */
  readonly outdatedHash: (password: string) => string | Promise<string>;
}

/** One promise of the port. */
export interface PasswordHasherCase {
  readonly name: string;
  readonly run: (harness: PasswordHasherHarness) => Promise<void>;
}

const PASSWORD = "correct horse battery";

/** The cases, in the order the port documents its calls. */
export const PASSWORD_HASHER_CONTRACT_CASES: readonly PasswordHasherCase[] = [
  {
    name: "matches the password a hash was made from, and no other",
    run: async ({ hasher }) => {
      const stored = await hasher.hash(PASSWORD);
      expect(await hasher.matches(PASSWORD, stored)).toBe(true);
      expect(await hasher.matches(`${PASSWORD} `, stored)).toBe(false);
      expect(await hasher.matches("", stored)).toBe(false);
    },
  },
  {
    name: "reads a password of 128 characters to its last one",
    run: async ({ hasher }) => {
      const start = "é".repeat(127);
      const stored = await hasher.hash(`${start}a`);
      expect(await hasher.matches(`${start}a`, stored)).toBe(true);
      expect(await hasher.matches(`${start}b`, stored)).toBe(false);
    },
  },
  {
    name: "never makes the same hash twice",
    run: async ({ hasher }) => {
      expect(await hasher.hash(PASSWORD)).not.toBe(await hasher.hash(PASSWORD));
    },
  },
  {
    name: "matches nothing when there is no hash",
    run: async ({ hasher }) => {
      expect(await hasher.matches(PASSWORD, null)).toBe(false);
    },
  },
  {
    name: "still matches a hash made in an older way, and wants it replaced",
    run: async ({ hasher, outdatedHash }) => {
      const stored = await outdatedHash(PASSWORD);
      expect(await hasher.matches(PASSWORD, stored)).toBe(true);
      expect(await hasher.matches("wrong", stored)).toBe(false);
      expect(hasher.shouldReplace(stored, PASSWORD)).toBe(true);
    },
  },
  {
    name: "keeps a hash it made itself",
    run: async ({ hasher }) => {
      const stored = await hasher.hash(PASSWORD);
      expect(hasher.shouldReplace(stored, PASSWORD)).toBe(false);
    },
  },
];
