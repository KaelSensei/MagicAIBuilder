/**
 * What Settings → Security asks the server about two-step sign-in, and what its
 * answers mean (I-61 slice 9). The secret and the codes live in the answers
 * only: nothing here stores or logs them.
 *
 * Browser only.
 *
 * @module components/settings/security/two-step/two-step-request
 */
import { z } from "zod";
import {
  askForPasskeyAnswer,
  proofFailureIn,
  proofNeededIn,
  type AskedProof,
  type PasskeyProofFailure,
  type ProofFailure,
} from "@/components/settings/reauth/reauth-request";
import type { ChangeOutcome } from "@/components/settings/security/useSecurityChange";
import {
  appToAddSchema,
  endedSessionsSchema,
  newRecoveryCodesSchema,
  turnedOnSchema,
  type AppToAdd,
} from "@/lib/auth/account-security/security-contract";

const ENDPOINT = "/api/user/two-step";

const CONFLICTS = ["already-on", "not-on", "start-again"] as const;

/** Why two-step sign-in is as it was. */
export type TwoStepRefusal =
  | (typeof CONFLICTS)[number]
  | "wrong-code"
  | "not-offered"
  /** Too many requests in a quarter of an hour. */
  | "wait"
  | "signed-out"
  /** Nothing says whether it changed: the answer may have been lost. */
  | "failed";

type Outcome<Done> = ChangeOutcome<Done, TwoStepRefusal>;

const refused = (why: TwoStepRefusal) => ({ kind: "refused", why }) as const;

const conflictSchema = z.object({ reason: z.enum(CONFLICTS) });

function send(url: string, method: string, body?: object) {
  return fetch(url, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => null);
}

const jsonIn = (response: Response): Promise<unknown> =>
  response.json().catch(() => null);

async function conflictIn(response: Response): Promise<TwoStepRefusal> {
  const body = await jsonIn(response);
  return conflictSchema.safeParse(body).data?.reason ?? "failed";
}

/** What an answer that did not do it says. */
async function refusalIn(response: Response): Promise<Outcome<never>> {
  const proof = await proofNeededIn(response);
  if (proof !== null) return { kind: "proof-needed", proof };
  switch (response.status) {
    case 401:
      return refused("signed-out");
    case 409:
      return refused(await conflictIn(response));
    case 422:
      return refused("wrong-code");
    case 429:
      return refused("wait");
    case 503:
      return refused("not-offered");
    default:
      return refused("failed");
  }
}

async function outcomeOf<Done>(
  response: Response | null,
  schema: z.ZodType<Done>
): Promise<Outcome<Done>> {
  if (response === null) return refused("failed");
  if (!response.ok) return refusalIn(response);
  const answer = schema.safeParse(await jsonIn(response));
  return answer.success
    ? { kind: "done", done: answer.data }
    : refused("failed");
}

/** Asks for the key of an app to add. Never rejects. */
export async function startTwoStep(): Promise<Outcome<AppToAdd>> {
  return outcomeOf(await send(ENDPOINT, "POST"), appToAddSchema);
}

/** The app's first code, and what the player ticked. */
export interface FirstCodeForm {
  readonly code: string;
  readonly endOtherSessions: boolean;
}

/** Turns two-step sign-in on. Never rejects. */
export async function confirmTwoStep(form: FirstCodeForm) {
  const response = await send(`${ENDPOINT}/confirm`, "POST", form);
  return outcomeOf(response, turnedOnSchema);
}

/** Makes new recovery codes, which void the others. Never rejects. */
export async function renewCodes(): Promise<Outcome<readonly string[]>> {
  const response = await send("/api/user/recovery-codes", "POST");
  const outcome = await outcomeOf(response, newRecoveryCodesSchema);
  return outcome.kind === "done"
    ? { kind: "done", done: outcome.done.recoveryCodes }
    : outcome;
}

/** Why two-step sign-in is still on. */
export type TurnOffFailure =
  | Exclude<ProofFailure, { readonly kind: "signInAgain" }>
  | Exclude<PasskeyProofFailure, { readonly kind: "notRecorded" }>
  | { readonly kind: "passkeyRefused" }
  /** The last proof is old: the password is wanted with the code. */
  | { readonly kind: "passwordRequired" }
  /** The same, for an account without a password: Google is asked first. */
  | { readonly kind: "proofNeeded"; readonly proof: AskedProof }
  | { readonly kind: "notOn" };

/** What came of it. */
export type TurnOffAnswer =
  { readonly kind: "off"; readonly ended: number } | TurnOffFailure;

async function turnOff(
  proof: object,
  endOtherSessions: boolean
): Promise<TurnOffAnswer> {
  const body = { proof, endOtherSessions };
  const response = await send(ENDPOINT, "DELETE", body);
  if (response === null) return { kind: "failed" };
  if (response.ok) {
    const answer = endedSessionsSchema.safeParse(await jsonIn(response));
    return answer.success
      ? { kind: "off", ended: answer.data.ended }
      : { kind: "failed" };
  }
  if (response.status === 401) return { kind: "signedOut" };
  if (response.status === 409) return { kind: "notOn" };
  const needed = await proofNeededIn(response);
  if (needed?.reason === "password-required") {
    return { kind: "passwordRequired" };
  }
  if (needed) return { kind: "proofNeeded", proof: needed };
  const failure = await proofFailureIn(response);
  if (failure !== null && failure.kind !== "signInAgain") return failure;
  // Any other refusal of a passkey: the server does not say which part was wrong.
  return { kind: response.status === 403 ? "passkeyRefused" : "failed" };
}

/** Turns two-step sign-in off with a code, and the password when it is asked for. Never rejects. */
export function turnOffWithCode(
  given: { readonly code: string; readonly password?: string },
  endOtherSessions: boolean
): Promise<TurnOffAnswer> {
  return turnOff({ kind: "code", ...given }, endOtherSessions);
}

/** Turns two-step sign-in off with one of the account's passkeys. Never rejects. */
export async function turnOffWithPasskey(
  endOtherSessions: boolean
): Promise<TurnOffAnswer> {
  const asked = await askForPasskeyAnswer();
  return asked.kind === "answered"
    ? turnOff({ kind: "passkey", answer: asked.answer }, endOtherSessions)
    : asked;
}
