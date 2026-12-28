/**
 * The in-memory fake of the `GoogleLinkStore` port. Tests only.
 *
 * @module auth/google-link/testing/in-memory-google-link-store
 */
import type {
  GoogleLinkStore,
  VerifiedAddress,
} from "@/lib/auth/google-link/google-link-store";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";

interface AccountRow {
  readonly address: string;
  readonly verifiedAt: Date | null;
}

/** The fake, with the calls a test sets it up and reads it with. */
export interface InMemoryGoogleLinkStore extends GoogleLinkStore {
  /** Makes an account known, with its Google identity if it has one. */
  readonly addAccount: (
    userId: string,
    address: string,
    googleId?: string
  ) => void;
  /** Whose each Google identity is. */
  readonly owners: () => ReadonlyMap<string, string>;
  readonly verifiedAt: (userId: string) => Date | null;
}

/** Builds a store without any account. */
export function inMemoryGoogleLinkStore(
  log: Pick<SecurityLog, "record">
): InMemoryGoogleLinkStore {
  const accounts = new Map<string, AccountRow>();
  const owners = new Map<string, string>();

  const noteVerified = async (verified: VerifiedAddress) => {
    const { userId, address, place, at } = verified;
    const account = accounts.get(userId);
    if (account?.address !== address || account.verifiedAt !== null) return;
    accounts.set(userId, { ...account, verifiedAt: at });
    await log.record(userId, {
      type: "email-verified",
      method: null,
      ...place,
      at,
    });
  };

  return {
    addAccount: (userId, address, googleId) => {
      accounts.set(userId, { address, verifiedAt: null });
      if (googleId !== undefined) owners.set(googleId, userId);
    },
    owners: () => owners,
    verifiedAt: (userId) => accounts.get(userId)?.verifiedAt ?? null,
    noteVerified,
    link: async ({ userId, googleId, verifiedAddress, place, at }) => {
      if (!accounts.has(userId)) return "no-account";
      if ([...owners.values()].includes(userId)) return "already-linked";
      if (owners.has(googleId)) return "taken";
      owners.set(googleId, userId);
      await log.record(userId, {
        type: "google-linked",
        method: null,
        ...place,
        at,
      });
      if (verifiedAddress !== null) {
        await noteVerified({ userId, address: verifiedAddress, place, at });
      }
      return "linked";
    },
  };
}
