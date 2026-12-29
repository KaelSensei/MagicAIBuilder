/**
 * What the server and the page of the second step agree on: its address, the
 * name of its Auth.js provider, and why a code was refused.
 *
 * Identity context. Pure, safe in the browser and on the Edge runtime.
 *
 * @module auth/two-step/second-step-page
 */

/** The page that asks for the code, without its locale. */
export const TWO_STEP_PATH = "/auth/two-step";

/** The Auth.js provider that checks the code and opens the session. */
export const SECOND_STEP_PROVIDER = "second-step";

/** Why no session was opened. `signIn()` gives it to the page as `code`. */
export const SECOND_STEP_REFUSALS = [
  "wrong-code",
  /** No sign-in waits in this browser: too late, or too many codes. */
  "expired",
  /** Too many wrong codes for the account or the address. A recovery code may still pass. */
  "wait",
  /** The server cannot check the codes of an app. A recovery code still passes. */
  "codes-unavailable",
] as const;

/** One of {@link SECOND_STEP_REFUSALS}. */
export type SecondStepRefusal = (typeof SECOND_STEP_REFUSALS)[number];

/** Reads the refusal `signIn()` answered; null for any other failure. */
export function secondStepRefusalIn(
  code: string | undefined
): SecondStepRefusal | null {
  return SECOND_STEP_REFUSALS.find((refusal) => refusal === code) ?? null;
}

/** Whether `signIn()` answered with the page of the second step: no session is open yet. */
export function leadsToSecondStep(url: string | null | undefined): boolean {
  // The base serves an address without an origin; it is never read.
  return !!url && new URL(url, "http://site").pathname === TWO_STEP_PATH;
}
