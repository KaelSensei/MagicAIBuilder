/**
 * What the account's settings ask the server about who is there, and what its
 * answers mean (I-61 slice 3).
 *
 * Browser only.
 *
 * @module components/settings/reauth/reauth-request
 */
import { z } from "zod";
import { retryAfterSeconds } from "@/components/settings/retry-after";
import {
  askPasskey,
  readRequestOptions,
} from "@/lib/auth/passkeys/browser-passkeys";
import type { ProofNeeded } from "@/lib/auth/reauthentication/prove-ownership";

const REAUTH_ENDPOINT = "/api/user/reauth";
const PASSKEY_ENDPOINT = `${REAUTH_ENDPOINT}/passkey`;

/** A refusal of the proof itself, whatever the action it was given for. */
export type ProofFailure =
  | { readonly kind: "wrongPassword" }
  | {
      readonly kind: "tooManyAttempts";
      /** Seconds until the next attempt, or null when the answer does not say. */
      readonly retryAfterSeconds: number | null;
    }
  /** No password to check, and the sign-in is too old. */
  | { readonly kind: "signInAgain" };

/** Why the session is not proven. */
export type ReauthFailure =
  | ProofFailure
  /** The proof is right, but the session could not remember it. */
  | { readonly kind: "notRecorded" }
  | { readonly kind: "signedOut" }
  | { readonly kind: "failed" };

/** What a sensitive action's answer asks for before it is done. */
export interface AskedProof {
  readonly reason: ProofNeeded;
  /** Whether one of the account's passkeys would do as well. */
  readonly passkey: boolean;
}

const refusalSchema = z.object({
  reason: z.string(),
  passkey: z.boolean().optional(),
});

async function refusalIn(response: Response) {
  const body: unknown = await response.json().catch(() => null);
  return refusalSchema.safeParse(body).data;
}

/**
 * What a sensitive action's answer asks for before it is done, or null when it
 * asks for nothing. It leaves the answer's body unread.
 */
export async function proofNeededIn(
  response: Response
): Promise<AskedProof | null> {
  if (response.status !== 403) return null;
  const refusal = await refusalIn(response.clone());
  const { reason, passkey = false } = refusal ?? {};
  return reason === "password-required" || reason === "sign-in-again"
    ? { reason, passkey }
    : null;
}

/** What an answer says is wrong with the proof, or null for any other failure. */
export async function proofFailureIn(
  response: Response
): Promise<ProofFailure | null> {
  if (response.status === 429) {
    return {
      kind: "tooManyAttempts",
      retryAfterSeconds: retryAfterSeconds(response),
    };
  }
  switch ((await refusalIn(response))?.reason) {
    case "wrong-password":
      return { kind: "wrongPassword" };
    case "sign-in-again":
      return { kind: "signInAgain" };
    default:
      return null;
  }
}

/** Gives the server one proof. @returns null once it counts, or why it does not */
async function give(url: string, proof: object): Promise<ReauthFailure | null> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(proof),
  }).catch(() => null);

  if (response === null) return { kind: "failed" };
  if (response.ok) return null;
  if (response.status === 401) return { kind: "signedOut" };
  if (response.status === 409) return { kind: "notRecorded" };
  return (await proofFailureIn(response)) ?? { kind: "failed" };
}

/**
 * Gives the password again, once. Never rejects.
 *
 * @returns null once this session counts as proven, or why it does not
 */
export function requestReauth(password: string): Promise<ReauthFailure | null> {
  return give(REAUTH_ENDPOINT, { password });
}

/** Why a passkey did not prove anything. */
export type PasskeyProofFailure =
  | Exclude<ReauthFailure, { readonly kind: "wrongPassword" | "signInAgain" }>
  /** The player closed the browser's question. */
  | { readonly kind: "givenUp" };

/**
 * Asks the browser for one of the account's passkeys, and gives it. Never
 * rejects.
 *
 * @returns null once this session counts as proven, or why it does not
 */
export async function requestPasskeyReauth(): Promise<PasskeyProofFailure | null> {
  const options = await readRequestOptions(`${PASSKEY_ENDPOINT}/options`);
  if (options === null) return { kind: "failed" };
  const outcome = await askPasskey(options);
  if (outcome.kind === "given-up") return { kind: "givenUp" };
  if (outcome.kind !== "answered") return { kind: "failed" };
  const failure = await give(PASSKEY_ENDPOINT, { answer: outcome.answer });
  return failure?.kind === "wrongPassword" || failure?.kind === "signInAgain"
    ? { kind: "failed" }
    : failure;
}
