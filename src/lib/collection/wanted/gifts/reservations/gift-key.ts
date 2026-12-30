/**
 * The key a browser draws for a giver without an account: whoever has it may change what they
 * reserved, and it says nothing of who they are.
 *
 * Collection context, shared by the browser and the server: pure. It is drawn by the browser, so that
 * a request sent again after a lost answer finds the same reservation. The server keeps only its hash.
 *
 * @module collection/wanted/gifts/reservations/gift-key
 */

/** The request header the key travels in: never an address, which logs keep. */
export const GIFT_KEY_HEADER = "x-gift-key";

/** 256 bits: nobody finds a key by trying some. */
const KEY_BYTES = 32;

/** 32 bytes in base64url. */
const GIFT_KEY = /^[\w-]{43}$/;

/** Whether a value taken from a header, an address or a browser's storage can be a key. */
export const isGiftKey = (value: unknown): value is string =>
  typeof value === "string" && GIFT_KEY.test(value);

/** @returns a new key, from the browser's own random source */
export function newGiftKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  const text = btoa(String.fromCharCode(...bytes));
  return text.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
