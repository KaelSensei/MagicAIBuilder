/**
 * The leaked passwords a test chooses, for code that takes the port.
 *
 * @module auth/leaked-passwords/testing/in-memory-leaked-passwords
 */
import type { LeakedPasswords } from "@/lib/auth/leaked-passwords/leaked-passwords";

/** @returns a source that knows these passwords and no other */
export function inMemoryLeakedPasswords(
  ...leaked: readonly string[]
): LeakedPasswords {
  const known = new Set(leaked);
  return { includes: async (password) => known.has(password) };
}

/** A source that does not answer. */
export const silentLeakedPasswords: LeakedPasswords = {
  includes: async () => {
    throw new Error("no answer");
  },
};
