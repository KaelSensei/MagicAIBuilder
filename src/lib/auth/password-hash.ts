/**
 * How passwords are hashed: Argon2id for every new hash, bcrypt only to check
 * the hashes made before it (I-61 requirement 5.5).
 *
 * Identity context, infrastructure, server only: the adapter of the
 * `PasswordHasher` port. Argon2 is native code, which neither a browser nor
 * the Edge middleware can load. Its settings are written here only, and each
 * hash carries its own.
 *
 * @module auth/password-hash
 */
import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { compare } from "bcryptjs";
import type { PasswordHasher } from "./password-hasher";

/**
 * The cost of a new hash: 19 MiB of memory, two passes, one thread. It is one
 * of the equivalent minimums of OWASP's Password Storage Cheat Sheet
 * (https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html,
 * read 2026-12-27). Its 46 MiB, one-pass equivalent would let fewer checks fit
 * in a server instance's memory.
 *
 * The library's default algorithm is Argon2id. Its `Algorithm` enum exists in
 * the types only (`const enum`), so a test on the hash's text holds it instead.
 *
 * To change it, generate a new {@link DUMMY_ARGON2_HASH} as well. The stored
 * hashes follow, each at its owner's next sign-in; until then they answer in
 * another time than an unknown address.
 */
const ARGON2_COST = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** What every hash of the current algorithm and cost starts with. Version 19 is Argon2's 1.3. */
const CURRENT_PREFIX = `$argon2id$v=19$m=${ARGON2_COST.memoryCost},t=${ARGON2_COST.timeCost},p=${ARGON2_COST.parallelism}$`;

const ARGON2_PREFIX = "$argon2id$";
/** `$2a$`, `$2b$` and `$2y$` are all bcrypt. */
const BCRYPT_PREFIX = "$2";

/** The bcrypt cost (log2 of the rounds) of every hash sign-up made before Argon2id. */
export const LEGACY_BCRYPT_COST = 12;

/**
 * bcrypt reads 72 bytes, the NUL byte that ends the password included, and
 * ignores the rest (bcryptjs 3.0.3 README, read 2026-12-27).
 */
const BCRYPT_BYTES = 72;

/**
 * What a password is checked against when the account has no hash of that
 * algorithm, or when there is no account, so that the work is always the same
 * (I-61 requirement 8.6).
 *
 * Both are hashes of 32 random bytes that nobody kept, so they are safe to
 * publish. They grant nothing: the answer is false whatever they match. Their
 * cost must equal that of the hashes accounts hold; a test compares them.
 */
export const DUMMY_ARGON2_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$WWsw0uXcpuPvZo/o+bK9zA$tML0Sxw3yufvLguVuNTvY5JaP69mTz+o4KdYh4km3Ao";
/** The same for bcrypt: see {@link DUMMY_ARGON2_HASH}. */
export const DUMMY_BCRYPT_HASH =
  "$2b$12$gBFvMSK3SSbhhAxDo9cPzuE3FGIbINlqcbbsiOBuW6WVr9lWt4BTW";

/** `storedHash` when it is of the algorithm `prefix` names, else null. */
function hashOf(prefix: string, storedHash: string | null): string | null {
  return storedHash?.startsWith(prefix) ? storedHash : null;
}

/**
 * Checks the password with both algorithms every time. An account that still
 * has a bcrypt hash then takes as long as one that has moved to Argon2id, and
 * as an unknown address. Once no account holds a bcrypt hash, the bcrypt half
 * can go: it is nine tenths of the time.
 */
async function matches(
  password: string,
  storedHash: string | null
): Promise<boolean> {
  const argon2Hash = hashOf(ARGON2_PREFIX, storedHash);
  const bcryptHash = hashOf(BCRYPT_PREFIX, storedHash);
  const [matchesArgon2, matchesBcrypt] = await Promise.all([
    verify(argon2Hash ?? DUMMY_ARGON2_HASH, password),
    compare(password, bcryptHash ?? DUMMY_BCRYPT_HASH),
  ]);
  return (
    (argon2Hash !== null && matchesArgon2) ||
    (bcryptHash !== null && matchesBcrypt)
  );
}

/**
 * A bcrypt hash stays when the password fills the 72 bytes it covers. What was
 * typed after them was never checked, so a slip there would become the only
 * password that opens the account, and nothing can reset it yet (I-61 slice
 * 12).
 */
function shouldReplace(storedHash: string, password: string): boolean {
  if (storedHash.startsWith(CURRENT_PREFIX)) return false;
  return (
    hashOf(BCRYPT_PREFIX, storedHash) === null ||
    Buffer.byteLength(password, "utf8") < BCRYPT_BYTES
  );
}

/** The hasher the app signs players up and in with. */
export const passwordHasher: PasswordHasher = {
  hash: (password) => hash(password, ARGON2_COST),
  matches,
  shouldReplace,
};
