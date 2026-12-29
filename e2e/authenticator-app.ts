/**
 * An authenticator app for a test: it takes the key a page shows and gives the
 * codes a phone would.
 *
 * @module e2e/authenticator-app
 */
import { APP_ALPHABET } from "@/lib/auth/two-step/base32";
import { codeAt, stepAt } from "@/lib/auth/two-step/totp";

function bytesOf(key: string): Buffer {
  const bits = [...key.replace(/\s/g, "")]
    .map((letter) => APP_ALPHABET.indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  return Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2))
  );
}

/**
 * @param key - as the page shows it
 * @returns the code of now, or of some steps of 30 seconds later: the site
 *   takes one step of drift, and never a step twice
 */
export function authenticatorApp(key: string) {
  const secret = bytesOf(key);
  return (stepsLater = 0) => codeAt(secret, stepAt(new Date()) + stepsLater);
}
