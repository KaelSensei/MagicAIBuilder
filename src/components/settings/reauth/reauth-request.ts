/**
 * What the account's settings ask the server about who is there, and what its
 * answers mean (I-61 slice 3).
 *
 * Browser only.
 *
 * @module components/settings/reauth/reauth-request
 */
import { z } from "zod";
import type { ProofNeeded } from "@/lib/auth/reauthentication/prove-ownership";
import { retryAfterSeconds } from "@/components/settings/retry-after";

const REAUTH_ENDPOINT = "/api/user/reauth";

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
  /** The password is right, but the session could not remember it. */
  | { readonly kind: "notRecorded" }
  | { readonly kind: "signedOut" }
  | { readonly kind: "failed" };

const refusalSchema = z.object({ reason: z.string() });

async function reasonOf(response: Response): Promise<string | undefined> {
  const body: unknown = await response.json().catch(() => null);
  return refusalSchema.safeParse(body).data?.reason;
}

/**
 * What a sensitive action's answer asks for before it is done, or null when it
 * asks for nothing. It leaves the answer's body unread.
 */
export async function proofNeededIn(
  response: Response
): Promise<ProofNeeded | null> {
  if (response.status !== 403) return null;
  const reason = await reasonOf(response.clone());
  return reason === "password-required" || reason === "sign-in-again"
    ? reason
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
  switch (await reasonOf(response)) {
    case "wrong-password":
      return { kind: "wrongPassword" };
    case "sign-in-again":
      return { kind: "signInAgain" };
    default:
      return null;
  }
}

/**
 * Gives the password again, once. Never rejects.
 *
 * @returns null once this session counts as proven, or why it does not
 */
export async function requestReauth(
  password: string
): Promise<ReauthFailure | null> {
  const response = await fetch(REAUTH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  }).catch(() => null);

  if (response === null) return { kind: "failed" };
  if (response.ok) return null;
  if (response.status === 401) return { kind: "signedOut" };
  if (response.status === 409) return { kind: "notRecorded" };
  return (await proofFailureIn(response)) ?? { kind: "failed" };
}
