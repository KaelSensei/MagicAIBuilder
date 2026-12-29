/**
 * The codes of an authenticator app: six digits that change every 30 seconds
 * (I-61 requirement 4.2).
 *
 * Identity context, pure but for Node's HMAC. HOTP is RFC 4226 and its clock is
 * RFC 6238: https://www.rfc-editor.org/rfc/rfc6238 (read 2026-12-28). SHA-1 is
 * the variant every authenticator app knows; its known collisions do not weaken
 * an HMAC.
 *
 * It does not remember anything: that a step serves once is the store's work
 * (`two-step-store.ts`).
 *
 * @module auth/two-step/totp
 */
import { createHmac, timingSafeEqual } from "node:crypto";

/** How long a code stays on the screen of the app. */
export const STEP_SECONDS = 30;
/** How many digits a code has. */
export const CODE_DIGITS = 6;
/** One step each way: a clock 30 seconds off, or a code typed as it changes. */
const DRIFTS = [-1, 0, 1] as const;

/** The number of 30-second steps since 1970, which a code is made from. */
export function stepAt(time: Date): number {
  return Math.floor(time.getTime() / 1000 / STEP_SECONDS);
}

/** The code an app shows during a step. */
export function codeAt(secret: Buffer, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", secret).update(counter).digest();
  // RFC 4226 section 5.3: the last four bits say which 31 bits become the code.
  const offset = digest.readUInt8(digest.length - 1) & 0xf;
  const number = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, "0");
}

/** Whether a text can be the code of an app. A recovery code never is. */
export function isAppCode(text: string): boolean {
  return /^\d{6}$/.test(text);
}

/**
 * The step a typed code belongs to, or null when the code is wrong. All three
 * steps are compared whatever the first ones say, each in constant time.
 *
 * @param code - as the player typed it, without spaces
 */
export function acceptedStep(
  secret: Buffer,
  code: string,
  now: Date
): number | null {
  if (!isAppCode(code)) return null;
  const typed = Buffer.from(code);
  const current = stepAt(now);
  let accepted: number | null = null;
  for (const drift of DRIFTS) {
    const expected = Buffer.from(codeAt(secret, current + drift));
    if (timingSafeEqual(expected, typed)) accepted = current + drift;
  }
  return accepted;
}
