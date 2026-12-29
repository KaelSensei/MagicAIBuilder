/**
 * Adds a passkey to an account, in two steps: the server sends a challenge, the
 * browser answers with a new public key (I-61 requirements 3.1 to 3.3).
 *
 * Identity context, application. **The first step needs a recent proof** of who
 * is there, which its caller checks. The second one needs none: the challenge
 * was sent to this very session after that proof, it lasts five minutes and
 * serves once. Asking again would refuse a player whose ten minutes ran out
 * while their device made the key, and leave it a key that opens nothing.
 *
 * @module auth/passkeys/register-passkey
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import { challengeFor, serves } from "./challenge";
import type { ChallengeStore } from "./challenge-store";
import {
  MAX_PASSKEYS,
  type AddOutcome,
  type PasskeyOwner,
  type PasskeyStore,
} from "./passkey-store";
import type { RelyingParty } from "./relying-party";
import {
  challengeIn,
  creationOptions,
  verifiedCredential,
  type CreationOptions,
} from "./webauthn";

/** What both steps need from the outside. */
export interface RegistrationPorts {
  /** Null where passkeys are not offered. */
  readonly party: RelyingParty | null;
  readonly challenges: ChallengeStore;
  readonly passkeys: Pick<PasskeyStore, "credentialsOf" | "add">;
  readonly now: () => Date;
}

/** What came of asking to add one. */
export type RegistrationStart =
  | { readonly status: "ready"; readonly options: CreationOptions }
  | { readonly status: "too-many" }
  /** Not on this address, or not before the migration. */
  | { readonly status: "unavailable" };

/**
 * @param account - the account of the session, as the browser will show it
 * @throws when the store fails
 */
export async function startRegistration(
  { party, challenges, passkeys, now }: RegistrationPorts,
  holder: SessionKey,
  account: Pick<PasskeyOwner, "email" | "name">
): Promise<RegistrationStart> {
  if (party === null) return { status: "unavailable" };
  const known = await passkeys.credentialsOf(holder.userId);
  if (known.length >= MAX_PASSKEYS) return { status: "too-many" };

  const options = await creationOptions(
    party,
    { id: holder.userId, ...account },
    known
  );
  const at = now();
  const purpose = { kind: "passkey-register", holder } as const;
  const isSent = await challenges.issue(
    challengeFor(options.challenge, purpose, at),
    at
  );
  return isSent ? { status: "ready", options } : { status: "unavailable" };
}

/** What the browser made, and what to call it. */
export interface NewPasskey {
  /** What `navigator.credentials.create` gave, as JSON. */
  readonly answer: unknown;
  readonly name: string;
  readonly place: ChangePlace;
}

/** What came of adding it. */
export type RegistrationOutcome =
  | AddOutcome
  /** The answer is not right, or not to a challenge this session waits for. */
  | { readonly status: "refused" };

/** @throws when the store fails; no passkey is then kept */
export async function finishRegistration(
  { party, challenges, passkeys, now }: RegistrationPorts,
  holder: SessionKey,
  { answer, name, place }: NewPasskey
): Promise<RegistrationOutcome> {
  const refused = { status: "refused" } as const;
  const challenge = challengeIn(answer);
  if (party === null || challenge === null) return refused;

  // Spent first: whatever is wrong with the answer, it cannot be tried again.
  const sent = await challenges.consume(challenge);
  const purpose = { kind: "passkey-register", holder } as const;
  if (sent === null || !serves(sent, purpose, now())) return refused;

  const made = await verifiedCredential(party, challenge, answer);
  if (made === null) return refused;
  return passkeys.add({
    ...made,
    userId: holder.userId,
    name,
    place,
    at: now(),
  });
}
