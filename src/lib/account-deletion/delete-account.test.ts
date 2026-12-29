/**
 * Who may delete an account, and what is left when they may not, with the real
 * use case on the in-memory store. The password check and its rate limit are
 * sign-in's own (`auth/password-attempt.ts`).
 */
import { hash } from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordHasher } from "@/lib/auth/password-hash";
import type { OwnershipClaim } from "@/lib/auth/reauthentication/prove-ownership";
import { PROOF_LASTS_MS } from "@/lib/auth/recent-proof";
import type { AccountStoreHarness } from "./testing/account-store-contract";
import { inMemoryAccountStore } from "./testing/in-memory-account-store";
import {
  deleteAccount,
  ownershipProofOf,
  type AccountDeletionOutcome,
} from "./delete-account";

const PASSWORD = "correct horse";
const NOW = Date.UTC(2026, 11, 26, 12);

/** Cheap on purpose: the cost of a hash is `password-hash.test.ts`'s subject. */
const PASSWORD_HASH = await hash(PASSWORD, 4);

let accounts: AccountStoreHarness;
let player = 0;

beforeEach(() => {
  accounts = inMemoryAccountStore();
});

/** An address of its own for each account: the attempts are counted per address. */
function seedAccount(passwordHash: string | null): Promise<string> {
  player += 1;
  return accounts.seedAccount({
    email: `Player-${player}@Delete.test`,
    passwordHash,
  });
}

function attempt(
  userId: string,
  claim: Omit<OwnershipClaim, "userId">
): Promise<AccountDeletionOutcome> {
  const request = new Request("http://localhost/api/user/profile");
  return deleteAccount(
    {
      store: accounts.store,
      admitAttempt: (email) => admitPasswordAttempt(email, request),
      codeRefusal: async () => null,
      passwordMatches: passwordHasher.matches,
      now: () => NOW,
    },
    { userId, ...claim }
  );
}

async function exists(userId: string): Promise<boolean> {
  return (await accounts.store.credentialsOf(userId)) !== null;
}

describe("an account with a password", () => {
  it("is deleted with its current password", async () => {
    const userId = await seedAccount(PASSWORD_HASH);

    expect(await attempt(userId, { password: PASSWORD })).toEqual({
      status: "deleted",
      shareTokens: [],
    });
    expect(await exists(userId)).toBe(false);
  });

  it("is kept without a password, however recent the sign-in", async () => {
    const userId = await seedAccount(PASSWORD_HASH);

    expect(await attempt(userId, { provenAt: NOW })).toEqual({
      status: "password-required",
    });
    expect(await exists(userId)).toBe(true);
  });

  it("is kept with a wrong password", async () => {
    const userId = await seedAccount(PASSWORD_HASH);

    expect(await attempt(userId, { password: "wrong" })).toEqual({
      status: "wrong-password",
    });
    expect(await exists(userId)).toBe(true);
  });

  it("is kept after five wrong passwords in a row, even with the right one next", async () => {
    const userId = await seedAccount(PASSWORD_HASH);
    for (let count = 0; count < 5; count++) {
      await attempt(userId, { password: "wrong" });
    }

    expect(await attempt(userId, { password: PASSWORD })).toEqual({
      status: "too-many-attempts",
      retryAfterMs: expect.any(Number),
    });
    expect(await exists(userId)).toBe(true);
  });

  it("counts wrong passwords only, and starts again after a right one", async () => {
    const userId = await seedAccount(PASSWORD_HASH);
    await accounts.failErasing(userId);
    for (let count = 0; count < 6; count++) {
      await expect(attempt(userId, { password: PASSWORD })).rejects.toThrow();
    }

    expect(await attempt(userId, { password: "wrong" })).toEqual({
      status: "wrong-password",
    });
  });

  it("shares those attempts with sign-in, whatever the case of the address", async () => {
    const userId = await seedAccount(PASSWORD_HASH);
    const signIn = new Request(
      "http://localhost/api/auth/callback/credentials"
    );
    for (let count = 0; count < 5; count++) {
      await admitPasswordAttempt(`player-${player}@delete.test`, signIn);
    }

    expect(await attempt(userId, { password: PASSWORD })).toMatchObject({
      status: "too-many-attempts",
    });
  });
});

describe("an account that signs in with Google only", () => {
  it("is deleted by a session signed in less than ten minutes ago", async () => {
    const userId = await seedAccount(null);

    const provenAt = NOW - PROOF_LASTS_MS + 1;

    expect(await attempt(userId, { provenAt })).toMatchObject({
      status: "deleted",
    });
    expect(await exists(userId)).toBe(false);
  });

  it.each([
    ["is older", NOW - PROOF_LASTS_MS],
    ["has no date, as those from before this check", undefined],
    ["is dated in the future", NOW + 1],
  ])("is kept when the sign-in %s", async (_name, provenAt) => {
    const userId = await seedAccount(null);

    expect(await attempt(userId, { provenAt, password: "any" })).toEqual({
      status: "sign-in-again",
    });
    expect(await exists(userId)).toBe(true);
  });
});

describe("any account", () => {
  it("names the share links to close", async () => {
    const userId = await seedAccount(null);
    await accounts.seedDeck({ ownerId: userId, shareToken: "abc" });

    expect(await attempt(userId, { provenAt: NOW })).toEqual({
      status: "deleted",
      shareTokens: ["abc"],
    });
  });

  it("counts as deleted when another tab deleted it first", async () => {
    const userId = await seedAccount(null);
    await accounts.store.erase(userId);

    expect(await attempt(userId, {})).toEqual({
      status: "deleted",
      shareTokens: [],
    });
  });

  it("counts as deleted when another tab deletes it during the check", async () => {
    const userId = await seedAccount(null);
    const { store } = accounts;
    accounts = {
      ...accounts,
      store: {
        ...store,
        erase: async (id) => {
          await store.erase(id);
          return store.erase(id);
        },
      },
    };

    expect(await attempt(userId, { provenAt: NOW })).toEqual({
      status: "deleted",
      shareTokens: [],
    });
  });

  it("fails and stays whole when the store does", async () => {
    const userId = await seedAccount(null);
    await accounts.failErasing(userId);

    await expect(attempt(userId, { provenAt: NOW })).rejects.toThrow();
    expect(await exists(userId)).toBe(true);
  });
});

describe("what the page asks for", () => {
  const proofOf = (userId: string, provenAt?: number) =>
    ownershipProofOf(
      { store: accounts.store, now: () => NOW },
      { userId, provenAt }
    );

  it("is the password when there is one", async () => {
    const userId = await seedAccount(PASSWORD_HASH);
    expect(await proofOf(userId, NOW)).toBe("password");
  });

  it("is nothing more right after a Google sign-in, a new one later", async () => {
    const userId = await seedAccount(null);
    expect(await proofOf(userId, NOW)).toBe("signed-in-recently");
    expect(await proofOf(userId)).toBe("sign-in-again");
  });

  it("is a new sign-in when the account is gone", async () => {
    expect(await proofOf("nobody", NOW)).toBe("sign-in-again");
  });
});
