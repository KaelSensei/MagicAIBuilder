/**
 * The guard of a route behind a recent proof (I-61 requirement 2.1): making an
 * API key and ending sessions. Call it after `requireAuth`.
 *
 * Identity context, HTTP edge, server only. Deleting the account does not use
 * it: that asks for the password each time (`prove-ownership.ts`).
 *
 * @module auth/reauthentication/require-recent-proof
 */
import "server-only";
import type { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/route-kit";
import { isRecentProof } from "@/lib/auth/recent-proof";
import type { CredentialsStore } from "./credentials-store";
import { credentialsStore } from "./prisma-credentials-store";
import { proofNeededBy } from "./prove-ownership";

/** What `requireAuth` says of the caller that the guard reads. */
export interface ProvenSession {
  readonly user: { readonly id: string };
  readonly provenAt?: number;
}

/**
 * @returns null when the owner proved to be there in the last ten minutes, or a
 *   403 whose `reason` says what to ask: `password-required` or `sign-in-again`
 * @throws when the account cannot be read to know which
 */
export async function recentProofRefusal(
  { user, provenAt }: ProvenSession,
  credentials: CredentialsStore = credentialsStore
): Promise<NextResponse | null> {
  if (isRecentProof(provenAt, Date.now())) return null;
  const reason = proofNeededBy(await credentials.credentialsOf(user.id));
  return jsonError(403, "Confirm that this account is yours", { reason });
}
