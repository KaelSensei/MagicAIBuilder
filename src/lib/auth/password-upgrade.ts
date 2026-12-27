/**
 * Moves an account to the current password hash when its player signs in, the
 * only moment the server knows the password (I-61 requirement 5.5).
 *
 * Identity context, application.
 *
 * @module auth/password-upgrade
 */
import type { PasswordHashStore } from "./password-hash-store";
import type { PasswordHasher } from "./password-hasher";

/** What the upgrade needs from the outside. */
export interface PasswordUpgradePorts {
  readonly hasher: Pick<PasswordHasher, "hash" | "shouldReplace">;
  readonly store: PasswordHashStore;
  /** Told of a failure. The error may quote the query, so it must not be logged whole. */
  readonly onFailure: (error: unknown) => void;
}

/** A password that was just checked, and proved right. */
export interface ProvenPassword {
  readonly userId: string;
  readonly password: string;
  /** The hash it matched. */
  readonly storedHash: string;
}

/**
 * Replaces the account's hash if it was made in an older way.
 *
 * Never throws: the player has proved who they are, and signs in whether or
 * not the new hash could be stored. The next sign-in tries again.
 */
export async function upgradePasswordHash(
  { hasher, store, onFailure }: PasswordUpgradePorts,
  { userId, password, storedHash }: ProvenPassword
): Promise<void> {
  if (!hasher.shouldReplace(storedHash, password)) return;
  try {
    const newHash = await hasher.hash(password);
    await store.replaceHash({ userId, currentHash: storedHash, newHash });
  } catch (error) {
    onFailure(error);
  }
}
