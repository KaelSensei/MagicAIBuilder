/**
 * Notes on the session that its account's owner is there (I-61 requirement
 * 2.2), so that sensitive actions do not ask again for ten minutes. With two-step
 * on, the password comes with a code, however recent the last one.
 *
 * Identity context, application. Only a password comes through here. A Google
 * round trip is a sign-in: Auth.js opens a new session, which starts proven.
 *
 * @module auth/reauthentication/reauthenticate
 */
import type { SessionStore } from "@/lib/auth/session-registry/session-store";
import type { CredentialsStore } from "./credentials-store";
import {
  ownershipRefusal,
  type OwnershipClaim,
  type OwnershipPorts,
  type OwnershipRefusal,
} from "./prove-ownership";

/** What the use case needs from the outside. */
export interface ReauthenticationPorts extends OwnershipPorts {
  readonly credentials: CredentialsStore;
  readonly sessions: Pick<SessionStore, "prove">;
}

/** A claim, and the session to note it on. */
export interface SessionProofClaim extends OwnershipClaim {
  /** Undefined for a caller the test bypass signed in: it has no session. */
  readonly sid?: string;
}

/** What came of it. Only `proven` opens the next ten minutes. */
export type ReauthenticationOutcome =
  | { readonly status: "proven" }
  /** The proof is right, but the session has no row to note it on. */
  | { readonly status: "not-recorded" }
  | OwnershipRefusal;

/**
 * Checks the password, then notes the time on the session's row.
 *
 * An account without a password whose sign-in is recent has nothing to add.
 *
 * @throws when a store fails; nothing is then noted
 */
export async function reauthenticate(
  ports: ReauthenticationPorts,
  claim: SessionProofClaim
): Promise<ReauthenticationOutcome> {
  const { userId, sid } = claim;
  const credentials = await ports.credentials.credentialsOf(userId);
  // Deleted since the session was checked: a new sign-in says so.
  if (credentials === null) return { status: "sign-in-again" };

  const refusal = await ownershipRefusal(ports, credentials, {
    ...claim,
    // A password alone must not add ten minutes to a proof that took a code.
    provenAt: credentials.passwordHash === null ? claim.provenAt : undefined,
  });
  if (refusal) return refusal;
  if (credentials.passwordHash === null) return { status: "proven" };

  const isNoted =
    sid !== undefined &&
    (await ports.sessions.prove({ userId, sid }, new Date(ports.now())));
  return { status: isNoted ? "proven" : "not-recorded" };
}
