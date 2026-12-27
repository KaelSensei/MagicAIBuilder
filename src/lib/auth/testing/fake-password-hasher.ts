/**
 * The in-memory stand-in for the `PasswordHasher` port: instant, and readable
 * in a failed assertion. Tests only.
 *
 * @module auth/testing/fake-password-hasher
 */
import type { PasswordHasher } from "@/lib/auth/password-hasher";

/** A hash made in an older way, which `shouldReplace` wants replaced. */
export function outdatedFakeHash(password: string): string {
  return `outdated:0:${password}`;
}

/** Builds a hasher of its own, which numbers its hashes. */
export function fakePasswordHasher(): PasswordHasher {
  let made = 0;
  return {
    hash: async (password) => {
      made += 1;
      return `current:${made}:${password}`;
    },
    matches: async (password, storedHash) =>
      storedHash?.replace(/^(?:current|outdated):\d+:/, "") === password,
    shouldReplace: (storedHash) => storedHash.startsWith("outdated:"),
  };
}
