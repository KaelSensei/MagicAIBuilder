/**
 * What every source of leaked passwords must answer, as cases any adapter's
 * test file runs.
 *
 * @module auth/leaked-passwords/testing/leaked-passwords-contract
 */
import { expect } from "vitest";
import type { LeakedPasswords } from "@/lib/auth/leaked-passwords/leaked-passwords";

/** A password every source under test must know. */
export const KNOWN_LEAK = "qwerty123456";

/** One promise of the port. */
export interface LeakedPasswordsCase {
  readonly name: string;
  readonly run: (source: LeakedPasswords) => Promise<void>;
}

/** The cases every adapter runs. */
export const LEAKED_PASSWORDS_CONTRACT_CASES: readonly LeakedPasswordsCase[] = [
  {
    name: "knows a leaked password, each time it is asked",
    run: async (source) => {
      expect(await source.includes(KNOWN_LEAK)).toBe(true);
      expect(await source.includes(KNOWN_LEAK)).toBe(true);
    },
  },
  {
    name: "does not know a password that never leaked",
    run: async (source) => {
      expect(await source.includes("a-long-test-password")).toBe(false);
      expect(await source.includes("\u{1F0A1} château de cartes")).toBe(false);
      expect(await source.includes("")).toBe(false);
    },
  },
  {
    name: "takes another case or a space for another password",
    run: async (source) => {
      expect(await source.includes("qWeRtY123456")).toBe(false);
      expect(await source.includes(`${KNOWN_LEAK} `)).toBe(false);
    },
  },
];
