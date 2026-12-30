/**
 * What a giver's browser remembers: the key to their reservations, and that they shop from a gift
 * page (I-56 requirements 4.3 and 4.6).
 *
 * Collection context, browser only. A browser that refuses its storage still works until the page
 * closes, and `remembersGiftKey` says so: the private link is then the only way back.
 *
 * @module collection/wanted/gifts/reservations/giver-memory
 */
import { isGiftKey, newGiftKey } from "./gift-key";

const KEY = "mab-gift-key";
/** Set once the private link was shown: it is shown once. */
const KEY_SHOWN = "mab-gift-key-shown";
/** For this tab alone, so that nobody who borrows the browser later sees the marks unasked. */
const SHOPPING = "mab-gift-shopping";

/** What a browser that keeps nothing knows, for as long as the page is open. */
let unkeptKey: string | null = null;
let wasShownHere = false;

function read(storage: "localStorage" | "sessionStorage", name: string) {
  try {
    return globalThis[storage].getItem(name);
  } catch {
    return null;
  }
}

function write(
  storage: "localStorage" | "sessionStorage",
  name: string,
  value: string
): boolean {
  try {
    globalThis[storage].setItem(name, value);
    return true;
  } catch {
    return false;
  }
}

/** @returns the browser's key, or null before its first reservation */
export function giftKey(): string | null {
  const stored = read("localStorage", KEY);
  return isGiftKey(stored) ? stored : unkeptKey;
}

/** @returns the browser's key, drawn and kept now when it has none */
export function ensureGiftKey(): string {
  const known = giftKey();
  if (known !== null) return known;
  const key = newGiftKey();
  keepGiftKey(key);
  return key;
}

/** Keeps a key that came with a private link; one the browser has already stays. */
export function keepGiftKey(key: string): void {
  if (giftKey() === null && !write("localStorage", KEY, key)) unkeptKey = key;
}

/** Whether the key is still there once the page is closed. */
export const remembersGiftKey = (): boolean =>
  isGiftKey(read("localStorage", KEY));

/** Whether the private link was shown in this browser. */
export const wasKeyShown = (): boolean =>
  wasShownHere || read("localStorage", KEY_SHOWN) !== null;

export function noteKeyShown(): void {
  wasShownHere = true;
  write("localStorage", KEY_SHOWN, "1");
}

/** Whether this tab said that it shops from the page of that link. */
export const isShoppingFrom = (token: string): boolean =>
  read("sessionStorage", SHOPPING) === token;

export function noteShoppingFrom(token: string): void {
  write("sessionStorage", SHOPPING, token);
}
