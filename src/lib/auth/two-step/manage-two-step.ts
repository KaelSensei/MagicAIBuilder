/**
 * What a signed-in player does with their two-step sign-in: adding an app,
 * turning it on with a first code, new recovery codes, turning it off (I-61
 * requirements 4.2, 4.3, 4.5 and 1.8).
 *
 * Identity context, application. Whether the player may is the caller's
 * subject: a recent proof for the first three, a code or a passkey each time to
 * turn it off.
 *
 * @module auth/two-step/manage-two-step
 */
import { randomBytes } from "node:crypto";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import { APP_ALPHABET, toBase32 } from "./base32";
import { newRecoveryCodes, recoveryCodeHash } from "./recovery-codes";
import { openSecret, sealSecret, type SecretKeys } from "./secret-box";
import { acceptedStep, CODE_DIGITS, STEP_SECONDS } from "./totp";
import type { Change, TwoStepStore } from "./two-step-store";

/** 160 bits, what requirement 4.2 and RFC 4226 ask of a secret. */
const SECRET_BYTES = 20;
/** The name the app shows beside the code. */
const ISSUER = "MagicAIBuilder";

/** What these use cases need from the outside. */
export interface TwoStepPorts {
  readonly twoStep: TwoStepStore;
  /** Null when the server has no key: two-step is then not offered. */
  readonly keys: SecretKeys | null;
  readonly now: () => Date;
}

/** What to add to an authenticator app. It is shown once and never logged. */
export interface AppKey {
  /** Base 32, for a player who types it. */
  readonly key: string;
  /** The same in the form a QR code carries. Not a link: it holds the secret. */
  readonly uri: string;
}

/** What came of adding an app. */
export type EnrolmentStart =
  | ({ readonly status: "ready" } & AppKey)
  | { readonly status: "already-on" }
  /** No key on this server, or not before the migration. */
  | { readonly status: "not-offered" };

/** https://github.com/google/google-authenticator/wiki/Key-Uri-Format (read 2026-12-28). */
function uriFor(key: string, email: string): string {
  const label = `${ISSUER}:${encodeURIComponent(email)}`;
  const query = new URLSearchParams({
    secret: key,
    issuer: ISSUER,
    algorithm: "SHA1",
    digits: String(CODE_DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${query}`;
}

/** Makes the secret of an app. It counts for nothing until a first code. */
export async function startEnrolment(
  { twoStep, keys, now }: TwoStepPorts,
  { userId, email }: { readonly userId: string; readonly email: string }
): Promise<EnrolmentStart> {
  if (keys === null) return { status: "not-offered" };
  const secret = randomBytes(SECRET_BYTES);
  const sealed = sealSecret(keys, userId, secret);
  const begun = await twoStep.begin(userId, sealed, now());
  switch (begun) {
    case "begun": {
      const key = toBase32(secret, APP_ALPHABET);
      return { status: "ready", key, uri: uriFor(key, email) };
    }
    case "already-on":
      return { status: begun };
    case "not-ready":
      return { status: "not-offered" };
    default: {
      const unhandled: never = begun;
      return unhandled;
    }
  }
}

/** The first code of the app being added. */
export interface FirstCode extends SessionKey, Pick<Change, "place"> {
  readonly code: string;
  readonly endOtherSessions: boolean;
}

/** What came of the first code. Only `on` changed anything. */
export type EnrolmentEnd =
  | {
      readonly status: "on";
      /** Shown once: the server keeps only their digests. */
      readonly recoveryCodes: readonly string[];
      readonly ended: number;
    }
  | { readonly status: "wrong-code" }
  | { readonly status: "already-on" }
  /** No app is being added, or another page started again since. */
  | { readonly status: "start-again" }
  | { readonly status: "not-offered" };

/** @returns new codes, and what is stored of them */
function freshCodes() {
  const recoveryCodes = newRecoveryCodes();
  const codeHashes = recoveryCodes.flatMap((code) => {
    const hash = recoveryCodeHash(code);
    return hash === null ? [] : [hash];
  });
  return { recoveryCodes, codeHashes };
}

/** Turns two-step on once the app shows a right code, which is spent with it. */
export async function confirmEnrolment(
  { twoStep, keys, now }: TwoStepPorts,
  { userId, sid, code, endOtherSessions, place }: FirstCode
): Promise<EnrolmentEnd> {
  if (keys === null) return { status: "not-offered" };
  const factor = await twoStep.factorOf(userId);
  if (factor === null) return { status: "start-again" };
  if (factor.confirmedAt) return { status: "already-on" };
  const secret = openSecret(keys, userId, factor);
  if (secret === null) return { status: "start-again" };

  const at = now();
  const step = acceptedStep(secret, code.replace(/\s/g, ""), at);
  if (step === null) return { status: "wrong-code" };
  const { recoveryCodes, codeHashes } = freshCodes();
  const { secretCiphertext } = factor;
  const confirmed = await twoStep.confirm({
    userId,
    sid,
    secretCiphertext,
    step,
    codeHashes,
    endOtherSessions,
    place,
    at,
  });
  return confirmed === null
    ? { status: "start-again" }
    : { status: "on", recoveryCodes, ended: confirmed.ended };
}

/**
 * Makes ten new recovery codes, which void the others.
 *
 * @returns the codes, shown once, or null when two-step is off
 */
export async function renewRecoveryCodes(
  { twoStep, now }: Pick<TwoStepPorts, "twoStep" | "now">,
  { userId, place }: { readonly userId: string } & Pick<Change, "place">
): Promise<readonly string[] | null> {
  const { recoveryCodes, codeHashes } = freshCodes();
  const change = { place, at: now() };
  return (await twoStep.renewRecoveryCodes(userId, codeHashes, change))
    ? recoveryCodes
    : null;
}
