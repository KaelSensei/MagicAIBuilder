/**
 * Encrypts the secret of an authenticator app before it reaches the database
 * (I-61 requirement 4.2): a stolen backup then opens nothing without the key,
 * which only the server's environment holds.
 *
 * Identity context, pure but for Node's crypto. AES-256-GCM, with the account
 * as additional data: a row copied to another account does not open. A key has
 * an id, the start of its SHA-256, stored beside what it closed, so a new key
 * can replace an old one while both are given (docs/security/security.md,
 * "Two-step sign-in").
 *
 * No error here carries a key or a secret.
 *
 * @module auth/two-step/secret-box
 */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const CIPHER = "aes-256-gcm";
/** What NIST SP 800-38D recommends for GCM. */
const IV_BYTES = 12;
const TAG_BYTES = 16;
/** 32 bytes in base64: 43 characters and one of padding. */
const KEY_TEXT = /^[A-Za-z0-9+/]{43}=$/;

/** A key, with the name the database keeps of it. */
export interface SecretKey {
  readonly id: string;
  readonly bytes: Buffer;
}

/** The keys the server has. The first closes; both open. */
export interface SecretKeys {
  readonly current: SecretKey;
  readonly previous: SecretKey | null;
}

/** A closed secret, as a row keeps it. */
export interface SealedSecret {
  /** Which key closed it. */
  readonly keyId: string;
  /** The IV, the tag and the encrypted bytes, in base64. */
  readonly secretCiphertext: string;
}

/**
 * Reads a key from the text of an environment variable.
 *
 * @param text - 32 bytes in base64, as `openssl rand -base64 32` prints them
 * @returns null for anything else
 */
export function secretKeyFrom(text: string): SecretKey | null {
  if (!KEY_TEXT.test(text)) return null;
  const bytes = Buffer.from(text, "base64");
  const id = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  return { id, bytes };
}

/** Closes a secret for one account, with the current key. */
export function sealSecret(
  { current }: SecretKeys,
  userId: string,
  secret: Buffer
): SealedSecret {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(CIPHER, current.bytes, iv);
  cipher.setAAD(boundTo(userId));
  const encrypted = Buffer.concat([cipher.update(secret), cipher.final()]);
  return {
    keyId: current.id,
    secretCiphertext: Buffer.concat([
      iv,
      cipher.getAuthTag(),
      encrypted,
    ]).toString("base64"),
  };
}

/**
 * Opens a secret, or answers null: the key that closed it is not here, the row
 * was changed, or it belongs to another account.
 */
export function openSecret(
  { current, previous }: SecretKeys,
  userId: string,
  { keyId, secretCiphertext }: SealedSecret
): Buffer | null {
  const key = [current, previous].find((held) => held?.id === keyId);
  if (!key) return null;
  const box = Buffer.from(secretCiphertext, "base64");
  try {
    const decipher = createDecipheriv(
      CIPHER,
      key.bytes,
      box.subarray(0, IV_BYTES),
      { authTagLength: TAG_BYTES }
    );
    decipher.setAAD(boundTo(userId));
    decipher.setAuthTag(box.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(box.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]);
  } catch {
    // Node says only that the tag does not fit. The caller logs the account's case.
    return null;
  }
}

function boundTo(userId: string): Buffer {
  return Buffer.from(`two-step:v1:${userId}`);
}
