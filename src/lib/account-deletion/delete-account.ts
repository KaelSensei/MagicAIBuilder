/**
 * Deletes an account once the caller has shown that it is theirs (I-38
 * requirement 6.1, I-61 requirement 2.2).
 *
 * Players context, application. A session alone proves too little for something
 * that cannot be undone. The check is the one behind every sensitive action
 * (`auth/reauthentication/prove-ownership.ts`), at its strictest: an account
 * with a password gives it for this very deletion, however recent the last time.
 *
 * @module account-deletion/delete-account
 */
import {
  ownershipRefusal,
  proofNeededBy,
  type OwnershipClaim,
  type OwnershipPorts,
  type OwnershipRefusal,
} from "@/lib/auth/reauthentication/prove-ownership";
import { isRecentProof } from "@/lib/auth/recent-proof";
import type { AccountStore } from "./account-store";

/** What the deletion needs from the outside. */
export interface AccountDeletionPorts extends OwnershipPorts {
  readonly store: AccountStore;
}

/** What became of the account. Only `deleted` has changed anything. */
export type AccountDeletionOutcome =
  | {
      readonly status: "deleted";
      /** The share links that went with it, whose cached pages must go too. */
      readonly shareTokens: readonly string[];
    }
  | OwnershipRefusal;

/** What an account's owner must do before the deletion. */
export type OwnershipProof =
  | "password"
  /** Nothing more: they signed in a moment ago. */
  | "signed-in-recently"
  | "sign-in-again";

const ALREADY_DELETED: AccountDeletionOutcome = {
  status: "deleted",
  shareTokens: [],
};

/**
 * Checks the claim, then deletes the account and everything it owns.
 *
 * An account that is already gone counts as deleted, so a repeated request is
 * harmless.
 *
 * @throws when the store fails; the account is then still whole
 */
export async function deleteAccount(
  ports: AccountDeletionPorts,
  claim: OwnershipClaim
): Promise<AccountDeletionOutcome> {
  const credentials = await ports.store.credentialsOf(claim.userId);
  if (credentials === null) return ALREADY_DELETED;

  const refusal = await ownershipRefusal(ports, credentials, claim);
  if (refusal) return refusal;

  const erased = await ports.store.erase(claim.userId);
  return erased === null ? ALREADY_DELETED : { status: "deleted", ...erased };
}

/**
 * What the account page asks for before it offers the deletion. The deletion
 * checks again by itself.
 */
export async function ownershipProofOf(
  { store, now }: Pick<AccountDeletionPorts, "store" | "now">,
  { userId, provenAt }: Omit<OwnershipClaim, "password">
): Promise<OwnershipProof> {
  const credentials = await store.credentialsOf(userId);
  if (proofNeededBy(credentials) === "password-required") return "password";
  return credentials !== null && isRecentProof(provenAt, now())
    ? "signed-in-recently"
    : "sign-in-again";
}
