/**
 * Asks the server to change the password, and says what its answer means (I-61
 * slice 6).
 *
 * Browser only.
 *
 * @module components/settings/security/password-request
 */
import {
  proofFailureIn,
  type ProofFailure,
} from "@/components/settings/reauth/reauth-request";
import { endedSessionsSchema } from "@/lib/auth/account-security/security-contract";

/** What the player filled in. */
export interface PasswordChangeForm {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly endOtherSessions: boolean;
  /** Of the second step, once the server asked for one. */
  readonly code?: string;
}

/** Why the change did not go through. */
export type PasswordChangeFailure =
  | Exclude<ProofFailure, { readonly kind: "signInAgain" }>
  /** The new password is known from a public leak. */
  | { readonly kind: "leakedPassword" }
  /** The password is no longer the one the server checked. */
  | { readonly kind: "changedMeanwhile" }
  | { readonly kind: "signedOut" }
  /** Nothing says whether it changed: the answer may have been lost. */
  | { readonly kind: "failed" };

/** What came of it. */
export type PasswordChangeAnswer =
  { readonly kind: "changed"; readonly ended: number } | PasswordChangeFailure;

/** Sends the change once. Never rejects. */
export async function requestPasswordChange(
  form: PasswordChangeForm
): Promise<PasswordChangeAnswer> {
  const response = await fetch("/api/user/password", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  }).catch(() => null);

  if (response === null) return { kind: "failed" };
  if (response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const answer = endedSessionsSchema.safeParse(body);
    return answer.success
      ? { kind: "changed", ended: answer.data.ended }
      : { kind: "failed" };
  }
  if (response.status === 401) return { kind: "signedOut" };
  if (response.status === 409) return { kind: "changedMeanwhile" };
  if (response.status === 422) return { kind: "leakedPassword" };
  const failure = await proofFailureIn(response);
  // Here it means that the account or this session is gone.
  if (failure?.kind === "signInAgain") return { kind: "signedOut" };
  return failure ?? { kind: "failed" };
}
