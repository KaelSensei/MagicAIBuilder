/**
 * What `DELETE /api/user/profile` answers, with the real use case, the real
 * password check and its rate limit, and the in-memory store in place of
 * PostgreSQL. Who may delete what is `delete-account.test.ts`'s subject.
 */
import { hash } from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccountStoreHarness } from "@/lib/account-deletion/testing/account-store-contract";
import { inMemoryAccountStore } from "@/lib/account-deletion/testing/in-memory-account-store";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordHasher } from "@/lib/auth/password-hash";
import {
  deleteAccountHandler,
  type DeleteAccountHandlerPorts,
} from "./delete-account-handler";

const PASSWORD = "correct horse";
const PASSWORD_HASH = await hash(PASSWORD, 4);

let accounts: AccountStoreHarness;
let userId: string;
let closedLinks: string[];
let attempts = 0;

beforeEach(async () => {
  attempts += 1;
  accounts = inMemoryAccountStore();
  closedLinks = [];
  userId = await accounts.seedAccount({
    email: `handler-${attempts}@delete.test`,
    passwordHash: PASSWORD_HASH,
  });
});

function send(
  body: unknown,
  ports: Partial<DeleteAccountHandlerPorts> = {}
): Promise<NextResponse> {
  const handle = deleteAccountHandler({
    requireAuth: async () => ({ session: { user: { id: userId } } }),
    store: accounts.store,
    admitAttempt: admitPasswordAttempt,
    codeRefusal: async () => null,
    passwordMatches: passwordHasher.matches,
    closeShareLink: (token) => closedLinks.push(token),
    now: Date.now,
    ...ports,
  });
  return handle(
    new NextRequest("http://localhost/api/user/profile", {
      method: "DELETE",
      headers: { cookie: "authjs.session-token=jwt" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

async function exists(id = userId): Promise<boolean> {
  return (await accounts.store.credentialsOf(id)) !== null;
}

describe("DELETE /api/user/profile", () => {
  it("deletes the account, closes its share links and signs the browser out", async () => {
    await accounts.seedDeck({ ownerId: userId, shareToken: "abc" });

    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(response.headers.getSetCookie().join()).toContain("Max-Age=0");
    expect(closedLinks).toEqual(["abc"]);
    expect(await exists()).toBe(false);
  });

  it.each([
    [{}, "password-required"],
    [{ password: "" }, "wrong-password"],
    [{ password: "wrong" }, "wrong-password"],
  ])(
    "answers 403 to %j, and keeps the account and the session",
    async (body, reason) => {
      const response = await send(body);

      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ reason });
      expect(response.headers.getSetCookie()).toEqual([]);
      expect(await exists()).toBe(true);
    }
  );

  it.each([
    ["no body", "", 400],
    ["a password that is not text", { password: ["x"] }, 400],
    ["a body that is no object", "[]", 400],
    ["a huge body", { password: "x".repeat(5_000) }, 413],
  ])("refuses %s, and keeps the account", async (_name, body, status) => {
    expect((await send(body)).status).toBe(status);
    expect(await exists()).toBe(true);
  });

  it("answers 429 and when to come back after too many wrong passwords", async () => {
    for (let count = 0; count < 5; count++) await send({ password: "wrong" });

    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await exists()).toBe(true);
  });

  it("keeps the account until the second step is passed", async () => {
    const asked: unknown[] = [];
    const response = await send(
      { password: PASSWORD, code: "123456" },
      {
        codeRefusal: async (proof) => {
          asked.push(proof);
          return { status: "code-required" };
        },
      }
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "code-required" });
    expect(asked).toMatchObject([{ userId, code: "123456" }]);
    expect(await exists()).toBe(true);
  });

  it("takes the account from the session only, whatever user the body names", async () => {
    const other = await accounts.seedAccount();

    await send({ password: PASSWORD, userId: other });

    expect(await exists(other)).toBe(true);
    expect(await exists()).toBe(false);
  });

  it("answers what the session check answers to a guest", async () => {
    const response = await send(
      { password: PASSWORD },
      {
        requireAuth: async () => ({
          error: new NextResponse(null, { status: 401 }),
        }),
      }
    );

    expect(response.status).toBe(401);
    expect(await exists()).toBe(true);
  });

  it("answers 500 when the store fails, and keeps the account and the session", async () => {
    await accounts.failErasing(userId);

    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(500);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await exists()).toBe(true);
  });

  it("still says the account is deleted when a cached page cannot be dropped", async () => {
    await accounts.seedDeck({ ownerId: userId, shareToken: "abc" });
    const closeShareLink = vi.fn(() => {
      throw new Error("no cache here");
    });

    const response = await send({ password: PASSWORD }, { closeShareLink });

    expect(closeShareLink).toHaveBeenCalled();
    expect(response.status).toBe(200);
  });
});
