/**
 * Checks that a player holds one of an account's passkeys: to sign in, or to
 * show that they are there before a sensitive action (I-61 requirements 2.2,
 * 3.2 and 3.3).
 *
 * Identity context, application. Every refusal reads the same to the caller, a
 * credential nobody registered included.
 *
 * @module auth/passkeys/check-passkey
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import { challengeFor, serves, type ChallengePurpose } from "./challenge";
import type { ChallengeStore } from "./challenge-store";
import type { PasskeyOwner, PasskeyStore } from "./passkey-store";
import type { RelyingParty } from "./relying-party";
import {
  assertionIn,
  challengeIn,
  isFiledUnder,
  requestOptions,
  verifiedUse,
  type RequestOptions,
} from "./webauthn";

/** What the check needs from the outside. */
export interface PasskeyCheckPorts {
  /** Null where passkeys are not offered. */
  readonly party: RelyingParty | null;
  readonly challenges: ChallengeStore;
  readonly passkeys: Pick<PasskeyStore, "credentialsOf" | "find" | "noteUse">;
  readonly log: Pick<SecurityLog, "record">;
  readonly now: () => Date;
}

/** What to ask the browser. */
export type CheckStart =
  | { readonly status: "ready"; readonly options: RequestOptions }
  /** The account that asks has none. Never said of a sign-in. */
  | { readonly status: "no-passkey" }
  /** Not on this address, or not before the migration. */
  | { readonly status: "unavailable" };

async function send(
  { party, challenges, now }: PasskeyCheckPorts,
  purpose: ChallengePurpose,
  known: Parameters<typeof requestOptions>[1]
): Promise<CheckStart> {
  if (party === null) return { status: "unavailable" };
  const options = await requestOptions(party, known);
  const at = now();
  const isSent = await challenges.issue(
    challengeFor(options.challenge, purpose, at),
    at
  );
  return isSent ? { status: "ready", options } : { status: "unavailable" };
}

/**
 * Starts a sign-in. It takes no address: the answer is the same whoever asks,
 * and tells nothing of who has an account.
 */
export function startSignIn(ports: PasskeyCheckPorts): Promise<CheckStart> {
  return send(ports, { kind: "passkey-sign-in", holder: null }, []);
}

/** Starts a proof by one of the account's own passkeys. */
export async function startProof(
  ports: PasskeyCheckPorts,
  holder: SessionKey
): Promise<CheckStart> {
  const known = await ports.passkeys.credentialsOf(holder.userId);
  if (known.length === 0) return { status: "no-passkey" };
  return send(ports, { kind: "passkey-proof", holder }, known);
}

/** An answer to check. */
export interface PasskeyClaim {
  /** What `navigator.credentials.get` gave, as JSON. */
  readonly answer: unknown;
  readonly purpose: ChallengePurpose;
  /** Where the request comes from, for the security log of the account found. */
  readonly placeOf: (userId: string) => ChangePlace;
}

/**
 * @returns the account whose passkey signed, or null; the challenge is spent
 *   either way
 * @throws when the store fails: nobody is then let in
 */
export async function checkPasskey(
  ports: PasskeyCheckPorts,
  { answer, purpose, placeOf }: PasskeyClaim
): Promise<PasskeyOwner | null> {
  const { party, challenges, passkeys, log, now } = ports;
  const challenge = challengeIn(answer);
  if (party === null || challenge === null) return null;

  // Spent first: whatever is wrong with the answer, it cannot be tried again.
  const sent = await challenges.consume(challenge);
  if (sent === null || !serves(sent, purpose, now())) return null;

  const assertion = assertionIn(answer);
  const passkey = assertion && (await passkeys.find(assertion.id));
  if (assertion === null || passkey === null) return null;
  const { owner } = passkey;
  if (!isHoldersOwn(purpose, owner.id)) return null;
  if (purpose.holder === null && !isFiledUnder(assertion, owner.id))
    return null;

  const use = await verifiedUse(party, { challenge, assertion }, passkey);
  if (use === null) return null;

  const at = now();
  const noted = await passkeys.noteUse({ id: passkey.id, ...use, at });
  if (noted === "backwards") {
    // The signature is right and older than the last: the key may be a copy.
    await log.record(owner.id, {
      type: "passkey-refused",
      method: null,
      ...placeOf(owner.id),
      at,
    });
  }
  return noted === "noted" ? owner : null;
}

/** A proof is given by the account that is asked, not by any other. */
function isHoldersOwn({ holder }: ChallengePurpose, ownerId: string): boolean {
  return holder === null || holder.userId === ownerId;
}
