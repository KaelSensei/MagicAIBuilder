/**
 * Recovery codes: what opens the account when the authenticator app is gone
 * (I-61 requirement 4.3).
 *
 * Identity context, pure but for Node's random numbers and SHA-256. A code has
 * 120 bits, above the 112 the requirement asks, which is why a plain SHA-256
 * may store it (OWASP ASVS 5.0, 6.5.2): nobody can try them all.
 *
 * @module auth/two-step/recovery-codes
 */
import { createHash, randomBytes } from "node:crypto";
import { HAND_ALPHABET, toBase32 } from "./base32";

/** How many codes one set holds. */
export const RECOVERY_CODES = 10;
/** 120 bits: a whole number of base 32 characters. */
const CODE_BYTES = 15;
const CODE_CHARACTERS = 24;
const GROUPS = /.{6}/g;

/** One set of new codes, as the player reads them: four groups of six characters. */
export function newRecoveryCodes(): readonly string[] {
  return Array.from({ length: RECOVERY_CODES }, () => {
    const code = toBase32(randomBytes(CODE_BYTES), HAND_ALPHABET);
    return (code.match(GROUPS) ?? []).join("-");
  });
}

/**
 * What is stored of a code, or null when the text cannot be one. Case, spaces
 * and hyphens do not matter, and the letters the codes never use are read as
 * the digits they look like.
 *
 * @param typed - what the player typed
 * @returns the SHA-256, in hexadecimal
 */
export function recoveryCodeHash(typed: string): string | null {
  const code = typed
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (code.length !== CODE_CHARACTERS) return null;
  if ([...code].some((character) => !HAND_ALPHABET.includes(character))) {
    return null;
  }
  return createHash("sha256").update(code).digest("hex");
}
