/**
 * The port an account's Google identity is kept behind (I-61 requirements 6.4
 * and 10.1).
 *
 * Identity context, application. `prisma-google-link-store.ts` is the
 * PostgreSQL adapter and `testing/in-memory-google-link-store.ts` the fake;
 * both pass the contract in `testing/google-link-store-contract.ts`. The row
 * of an account made with Google is written by Auth.js, not here.
 *
 * @module auth/google-link/google-link-store
 */
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";

/** An address Google vouches for, and the account it was shown to. */
export interface VerifiedAddress {
  readonly userId: string;
  /** In lower case (`google-claim.ts`). */
  readonly address: string;
  readonly place: ChangePlace;
  readonly at: Date;
}

/** A Google identity to add to an account. */
export interface GoogleLink {
  readonly userId: string;
  /** Google's own id of the person, `sub`: unlike an address, it never changes hands. */
  readonly googleId: string;
  /** The address Google vouches for, or null. It need not be the account's. */
  readonly verifiedAddress: string | null;
  readonly place: ChangePlace;
  readonly at: Date;
}

/** What came of it. Only `linked` wrote anything. */
export type LinkResult =
  | "linked"
  /** The account has a Google identity, this one or another. */
  | "already-linked"
  /** The identity opens another account. */
  | "taken"
  | "no-account";

/** Where the identities are kept. Every call rejects when the store fails. */
export interface GoogleLinkStore {
  /**
   * Adds the identity, notes the address as verified when it is the account's
   * own, and writes the lines of the security log: all together or not at all.
   */
  readonly link: (link: GoogleLink) => Promise<LinkResult>;
  /**
   * Notes that the account's address was verified, with a line of the log, when
   * `address` is the account's and nothing said so before. The first date stays.
   */
  readonly noteVerified: (verified: VerifiedAddress) => Promise<void>;
}
