/**
 * Writes bytes in base 32, five bits a character, for the two things a player
 * may have to type: the key of their app and a recovery code.
 *
 * Identity context, pure. No padding: both are a whole number of characters.
 *
 * @module auth/two-step/base32
 */

/** RFC 4648 section 6, which authenticator apps read. */
export const APP_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/**
 * Crockford's, without I, L, O and U, so that a handwritten code reads one way
 * only: https://www.crockford.com/base32.html (read 2026-12-28).
 */
export const HAND_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * @param bytes - a multiple of five bytes, so that no bit is left over
 * @param alphabet - 32 characters
 * @throws when some bits would be lost
 */
export function toBase32(bytes: Uint8Array, alphabet: string): string {
  if (bytes.length % 5 !== 0) throw new Error("Not a multiple of five bytes");
  let text = "";
  let held = 0;
  let bits = 0;
  for (const byte of bytes) {
    held = (held << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      text += alphabet.charAt(held >> bits);
      held &= (1 << bits) - 1;
    }
  }
  return text;
}
