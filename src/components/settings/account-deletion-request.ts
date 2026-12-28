/**
 * Asks `DELETE /api/user/profile` to delete the signed-in account and turns the
 * answer into what Settings → Account shows (I-38 slice 5).
 *
 * Browser only. A failure says whether the account still exists. When the
 * answer was lost or is a server error, only the server knows, so it is asked;
 * when it cannot tell either, the result says that instead of guessing.
 *
 * @module components/settings/account-deletion-request
 */
import { proofFailureIn, type ProofFailure } from "./reauth/reauth-request";

const PROFILE_ENDPOINT = "/api/user/profile";

/** Why the account was not deleted, or may not have been. */
export type AccountDeletionFailure =
  | ProofFailure
  | { readonly kind: "kept" }
  /** No session any more: it ended, or the account is gone. */
  | { readonly kind: "signedOut" }
  /** The server does not answer. */
  | { readonly kind: "unknown" };

/**
 * Sends the deletion once. Never rejects.
 *
 * @param password - the current password, or null for an account without one
 * @param code - of the second step, once the server asked for one
 * @returns null once the account is deleted, or why it is not
 */
export async function requestAccountDeletion(
  password: string | null,
  code?: string
): Promise<AccountDeletionFailure | null> {
  const response = await fetch(PROFILE_ENDPOINT, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: password ?? undefined, code }),
  }).catch(() => null);

  if (response === null || response.status >= 500) return askWhetherItExists();
  if (response.ok) return null;
  if (response.status === 401) return { kind: "signedOut" };
  return (await proofFailureIn(response)) ?? { kind: "kept" };
}

/** Reads the profile, which exists as long as the account does. */
async function askWhetherItExists(): Promise<AccountDeletionFailure> {
  const response = await fetch(PROFILE_ENDPOINT, { cache: "no-store" }).catch(
    () => null
  );
  if (response?.ok) return { kind: "kept" };
  return { kind: response?.status === 401 ? "signedOut" : "unknown" };
}
