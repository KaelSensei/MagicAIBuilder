/**
 * The port an account's passkeys are kept behind (I-61 requirement 3).
 *
 * Identity context, application. `prisma-passkey-store.ts` is the PostgreSQL
 * adapter and `testing/in-memory-passkey-store.ts` the fake; both pass the
 * contract in `testing/passkey-store-contract.ts`.
 *
 * @module auth/passkeys/passkey-store
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import type { OtherWaysIn } from "./ways-in";

/** The most passkeys one account holds: far more than one person's devices. */
export const MAX_PASSKEYS = 20;

/** The longest name a player gives a passkey, in UTF-16 units. */
export const MAX_PASSKEY_NAME = 60;

/** How a browser names a credential it holds. */
export interface CredentialHandle {
  /** Base64url. */
  readonly credentialId: string;
  readonly transports: readonly string[];
}

/** What a new passkey gives the server. */
export interface NewCredential extends CredentialHandle {
  /** COSE. */
  readonly publicKey: Uint8Array<ArrayBuffer>;
  readonly counter: number;
  readonly backedUp: boolean;
}

/** A passkey as its owner sees it: neither its key nor its credential id. */
export interface OwnPasskey {
  /** The row's id, which opens nothing. */
  readonly id: string;
  readonly name: string;
  readonly backedUp: boolean;
  readonly createdAt: Date;
  /** Null until it signs in. */
  readonly lastUsedAt: Date | null;
}

/** An account's passkeys, and what else opens it. */
export interface AccountWaysIn extends OtherWaysIn {
  /** The oldest first. */
  readonly passkeys: readonly OwnPasskey[];
}

/** What a sign-in needs of the account a passkey opens. */
export interface PasskeyOwner {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
  readonly image: string | null;
}

/** A passkey as a check of its signature reads it. */
export interface PasskeyRecord extends CredentialHandle {
  readonly id: string;
  readonly publicKey: Uint8Array<ArrayBuffer>;
  readonly owner: PasskeyOwner;
}

/** A passkey to keep. */
export interface PasskeyToAdd extends NewCredential {
  readonly userId: string;
  readonly name: string;
  readonly place: ChangePlace;
  readonly at: Date;
}

/** What came of adding one. Only `added` wrote anything. */
export type AddOutcome =
  | { readonly status: "added"; readonly passkey: OwnPasskey }
  /** The account has {@link MAX_PASSKEYS}. */
  | { readonly status: "too-many" }
  /** The credential is an account's already, this one's or another's. */
  | { readonly status: "already-registered" }
  | { readonly status: "no-account" };

/** A signature that was right, to note on its passkey. */
export interface PasskeyUse {
  readonly id: string;
  readonly counter: number;
  readonly backedUp: boolean;
  readonly at: Date;
}

/** A passkey to take away. */
export interface PasskeyRemoval extends SessionKey {
  /** The row's id. */
  readonly id: string;
  /** Whether every session but `sid` ends with it (requirement 1.8). */
  readonly endOtherSessions: boolean;
  readonly place: ChangePlace;
  readonly at: Date;
}

/** What came of it. Only `removed` wrote anything. */
export type RemovalOutcome =
  | { readonly status: "removed"; readonly ended: number }
  /** Not one of the account's passkeys. */
  | { readonly status: "not-found" }
  /** Nothing else opens the account (requirement 7.5). */
  | { readonly status: "last-way-in" };

/** Where passkeys are kept. Every call rejects when the store fails. */
export interface PasskeyStore {
  /** @returns null when the table does not exist yet, or the account is gone */
  readonly waysIn: (userId: string) => Promise<AccountWaysIn | null>;
  /** The account's credentials, for its own browser; none before the migration. */
  readonly credentialsOf: (
    userId: string
  ) => Promise<readonly CredentialHandle[]>;
  /** @returns null for a credential no account has */
  readonly find: (credentialId: string) => Promise<PasskeyRecord | null>;
  /** Keeps a passkey and writes a line of the security log, together. */
  readonly add: (passkey: PasskeyToAdd) => Promise<AddOutcome>;
  /** @returns false when it is not one of the account's passkeys */
  readonly rename: (
    userId: string,
    id: string,
    name: string
  ) => Promise<boolean>;
  /**
   * Notes a use, in one statement that also checks the signature counter: it
   * must grow, except that an authenticator which keeps none always says zero.
   *
   * @returns `backwards` when it does not grow, so that the key may have been
   *   copied, and `gone` when the passkey was removed meanwhile; nothing is
   *   then noted
   */
  readonly noteUse: (
    use: PasskeyUse
  ) => Promise<"noted" | "backwards" | "gone">;
  /**
   * Takes a passkey away, unless it is the last way in; may end the other
   * sessions; and writes the lines of the security log. All together or not at
   * all, and one removal after the other for one account.
   */
  readonly remove: (removal: PasskeyRemoval) => Promise<RemovalOutcome>;
}
