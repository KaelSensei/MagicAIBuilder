/**
 * The guard of a route behind a recent proof (I-61 requirement 2.1): making an
 * API key, ending sessions, adding and removing a passkey. Call it after
 * `requireAuth`.
 *
 * Identity context, HTTP edge, server only. Deleting the account does not use
 * it: that asks for the password each time (`prove-ownership.ts`).
 *
 * @module auth/reauthentication/require-recent-proof
 */
import "server-only";
import type { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/route-kit";
import { hasPasskey } from "@/lib/auth/passkeys/passkey-ports";
import { isRecentProof } from "@/lib/auth/recent-proof";
import type { CredentialsStore } from "./credentials-store";
import { credentialsStore } from "./prisma-credentials-store";
import { proofNeededBy } from "./prove-ownership";

/** What `requireAuth` says of the caller that the guard reads. */
export interface ProvenSession {
  readonly user: { readonly id: string };
  readonly provenAt?: number;
}

/** Where the guard reads what an account can prove itself with. */
export interface ProofSources extends CredentialsStore {
  /** Whether the account has a passkey this site can ask for. */
  readonly hasPasskey: (userId: string) => Promise<boolean>;
}

/** The sources the app reads. */
export const proofSources: ProofSources = { ...credentialsStore, hasPasskey };

/**
 * @returns null when the owner proved to be there in the last ten minutes, or a
 *   403 whose `reason` says what to ask: `password-required` or
 *   `sign-in-again`. `passkey` is true when a passkey would do as well
 * @throws when the account cannot be read to know which
 */
export async function recentProofRefusal(
  { user, provenAt }: ProvenSession,
  sources: ProofSources = proofSources
): Promise<NextResponse | null> {
  if (isRecentProof(provenAt, Date.now())) return null;
  const [credentials, passkey] = await Promise.all([
    sources.credentialsOf(user.id),
    sources.hasPasskey(user.id),
  ]);
  return jsonError(403, "Confirm that this account is yours", {
    reason: proofNeededBy(credentials),
    passkey,
  });
}
