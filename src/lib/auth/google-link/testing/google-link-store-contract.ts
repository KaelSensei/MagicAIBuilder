/**
 * What every `GoogleLinkStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/google-link/testing/google-link-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import type {
  GoogleLink,
  GoogleLinkStore,
} from "@/lib/auth/google-link/google-link-store";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";

/** An account a test made. */
export interface SeededAccount {
  readonly userId: string;
  readonly address: string;
}

/** A store under test, with a way to fill it and to look inside. */
export interface GoogleLinkStoreHarness {
  readonly links: GoogleLinkStore;
  readonly log: SecurityLog;
  /** Makes an account of its own address, with a Google identity if one is given. */
  readonly seedAccount: (googleId?: string) => Promise<SeededAccount>;
  /** Whose a Google identity is, or null. */
  readonly ownerOf: (googleId: string) => Promise<string | null>;
  readonly verifiedAt: (userId: string) => Promise<Date | null>;
}

/** One promise of the port. */
export interface GoogleLinkStoreCase {
  readonly name: string;
  readonly run: (harness: GoogleLinkStoreHarness) => Promise<void>;
}

const AT = new Date("2026-12-28T10:00:00.000Z");
const LATER = new Date("2026-12-28T12:00:00.000Z");
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;

/** An identity nobody has, to add to an account. */
export function aLink(
  userId: string,
  over: Partial<GoogleLink> = {}
): GoogleLink {
  return {
    userId,
    googleId: `google-${randomUUID()}`,
    verifiedAddress: null,
    place: PLACE,
    at: AT,
    ...over,
  };
}

/** The types of the account's log lines, sorted. */
export async function loggedTypes(
  { log }: Pick<GoogleLinkStoreHarness, "log">,
  userId: string
): Promise<readonly string[]> {
  const lines = (await log.latest(userId, new Date(0), 50)) ?? [];
  return lines.map(({ type }) => type).toSorted();
}

/** The cases every adapter runs. */
export const GOOGLE_LINK_STORE_CONTRACT_CASES: readonly GoogleLinkStoreCase[] =
  [
    {
      name: "links an identity and logs it, with where it was done",
      run: async (harness) => {
        const { userId } = await harness.seedAccount();
        const link = aLink(userId);

        expect(await harness.links.link(link)).toBe("linked");

        expect(await harness.ownerOf(link.googleId)).toBe(userId);
        expect(await harness.log.latest(userId, new Date(0), 50)).toEqual([
          { type: "google-linked", method: null, ...PLACE, at: AT },
        ]);
        expect(await harness.verifiedAt(userId)).toBeNull();
      },
    },
    {
      name: "refuses an identity that opens another account, and changes neither",
      run: async (harness) => {
        const googleId = `google-${randomUUID()}`;
        const grace = await harness.seedAccount(googleId);
        const ada = await harness.seedAccount();

        // Even when Google vouches for Ada's own address.
        const outcome = await harness.links.link(
          aLink(ada.userId, { googleId, verifiedAddress: ada.address })
        );

        expect(outcome).toBe("taken");
        expect(await harness.ownerOf(googleId)).toBe(grace.userId);
        expect(await harness.verifiedAt(ada.userId)).toBeNull();
        for (const { userId } of [ada, grace]) {
          expect(await loggedTypes(harness, userId)).toEqual([]);
        }
      },
    },
    {
      name: "keeps one identity for each account",
      run: async (harness) => {
        const first = `google-${randomUUID()}`;
        const { userId } = await harness.seedAccount(first);
        const second = aLink(userId);

        for (const link of [second, aLink(userId, { googleId: first })]) {
          expect(await harness.links.link(link)).toBe("already-linked");
        }

        expect(await harness.ownerOf(second.googleId)).toBeNull();
        expect(await loggedTypes(harness, userId)).toEqual([]);
      },
    },
    {
      // The answer must not say who has the identity asked for.
      name: "says that the account is linked before it says that an identity is taken",
      run: async (harness) => {
        const graces = `google-${randomUUID()}`;
        await harness.seedAccount(graces);
        const ada = await harness.seedAccount(`google-${randomUUID()}`);

        expect(
          await harness.links.link(aLink(ada.userId, { googleId: graces }))
        ).toBe("already-linked");
      },
    },
    {
      name: "lets one of two links of one account at once pass",
      run: async (harness) => {
        const { userId } = await harness.seedAccount();

        const outcomes = await Promise.all([
          harness.links.link(aLink(userId)),
          harness.links.link(aLink(userId)),
        ]);

        expect(outcomes.toSorted()).toEqual(["already-linked", "linked"]);
        expect(await loggedTypes(harness, userId)).toEqual(["google-linked"]);
      },
    },
    {
      name: "gives an identity asked for by two accounts at once to one of them",
      run: async (harness) => {
        const googleId = `google-${randomUUID()}`;
        const accounts = [
          await harness.seedAccount(),
          await harness.seedAccount(),
        ];

        const outcomes = await Promise.all(
          accounts.map(({ userId }) =>
            harness.links.link(aLink(userId, { googleId }))
          )
        );

        expect(outcomes.toSorted()).toEqual(["linked", "taken"]);
      },
    },
    {
      name: "links nothing to an account that is gone",
      run: async (harness) => {
        const link = aLink("nobody");
        expect(await harness.links.link(link)).toBe("no-account");
        expect(await harness.ownerOf(link.googleId)).toBeNull();
      },
    },
    {
      name: "notes the account's own address as verified with the link",
      run: async (harness) => {
        const { userId, address } = await harness.seedAccount();

        await harness.links.link(aLink(userId, { verifiedAddress: address }));

        expect(await harness.verifiedAt(userId)).toEqual(AT);
        expect(await loggedTypes(harness, userId)).toEqual([
          "email-verified",
          "google-linked",
        ]);
      },
    },
    {
      name: "links an identity with another address, and verifies nothing",
      run: async (harness) => {
        const { userId } = await harness.seedAccount();
        const verifiedAddress = "someone-else@example.com";

        expect(
          await harness.links.link(aLink(userId, { verifiedAddress }))
        ).toBe("linked");

        expect(await harness.verifiedAt(userId)).toBeNull();
        expect(await loggedTypes(harness, userId)).toEqual(["google-linked"]);
      },
    },
    {
      name: "notes a verified address once, and keeps the first date",
      run: async (harness) => {
        const { userId, address } = await harness.seedAccount();
        const verified = { userId, address, place: PLACE, at: AT };

        await harness.links.noteVerified(verified);
        await harness.links.noteVerified({ ...verified, at: LATER });

        expect(await harness.verifiedAt(userId)).toEqual(AT);
        expect(await loggedTypes(harness, userId)).toEqual(["email-verified"]);
      },
    },
    {
      name: "does not verify an account by another address",
      run: async (harness) => {
        const { userId } = await harness.seedAccount();

        await harness.links.noteVerified({
          userId,
          address: "someone-else@example.com",
          place: PLACE,
          at: AT,
        });

        expect(await harness.verifiedAt(userId)).toBeNull();
        expect(await loggedTypes(harness, userId)).toEqual([]);
      },
    },
  ];
