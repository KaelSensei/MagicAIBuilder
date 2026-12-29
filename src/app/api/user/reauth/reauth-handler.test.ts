/**
 * What `POST /api/user/reauth` answers, and what the session may do after it,
 * with the real use case, password check and rate limit on in-memory stores.
 */
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordHasher } from "@/lib/auth/password-hash";
import type { AccountCredentials } from "@/lib/auth/reauthentication/credentials-store";
import { recentProofRefusal } from "@/lib/auth/reauthentication/require-recent-proof";
import type { NewSession } from "@/lib/auth/session-registry/session-store";
import {
  aSessionAccount,
  inMemorySessionStore,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { reauthHandler, type ReauthHandlerPorts } from "./reauth-handler";

const PASSWORD = "correct horse";
const PASSWORD_HASH = await hash(PASSWORD, 4);
const YESTERDAY = new Date(Date.now() - 24 * 3_600_000);
const NEXT_MONTH = new Date(Date.now() + 30 * 24 * 3_600_000);

let registry: InMemorySessionStore;
let credentials: AccountCredentials | null;
let userId: string;
let player = 0;

const SESSION: Omit<NewSession, "userId"> = {
  sid: "this-session",
  method: "password",
  browser: null,
  os: null,
  country: null,
  deviceId: null,
  createdAt: YESTERDAY,
  absoluteExpiresAt: NEXT_MONTH,
  reauthenticatedAt: YESTERDAY,
};

beforeEach(async () => {
  player += 1;
  userId = `player-${player}`;
  registry = inMemorySessionStore();
  registry.addAccount(aSessionAccount(userId));
  await registry.store.open({ ...SESSION, userId });
  // An address of its own: wrong passwords are counted per address.
  credentials = {
    email: `Reauth-${player}@test.com`,
    passwordHash: PASSWORD_HASH,
  };
});

function send(
  body: unknown,
  ports: Partial<ReauthHandlerPorts> = {}
): Promise<NextResponse> {
  const handle = reauthHandler({
    requireAuth: async () => ({ session: aSession() }),
    credentials: { credentialsOf: async () => credentials },
    sessions: registry.store,
    admitAttempt: admitPasswordAttempt,
    codeRefusal: async () => null,
    passwordMatches: passwordHasher.matches,
    now: Date.now,
    ...ports,
  });
  return handle(
    new Request("http://localhost/api/user/reauth", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

function aSession(provenAt = YESTERDAY.getTime()) {
  return { user: aSessionAccount(userId), sid: SESSION.sid, provenAt };
}

/** The proof the session's row holds. */
async function provenAt(): Promise<number | undefined> {
  const found = await registry.store.find({ userId, sid: SESSION.sid });
  return found?.record === "no-registry"
    ? undefined
    : found?.record?.reauthenticatedAt?.getTime();
}

describe("POST /api/user/reauth", () => {
  it("opens ten minutes of this session with the right password", async () => {
    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    const session = aSession(await provenAt());
    expect(await recentProofRefusal(session)).toBeNull();
  });

  it.each([
    [{}, "password-required"],
    [{ password: "" }, "wrong-password"],
    [{ password: "wrong" }, "wrong-password"],
  ])("answers 403 to %j, and notes nothing", async (body, reason) => {
    const response = await send(body);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason });
    expect(await provenAt()).toBe(YESTERDAY.getTime());
  });

  it.each(["code-required", "wrong-code", "codes-unavailable"] as const)(
    "notes nothing while the second step answers %s",
    async (status) => {
      const asked: unknown[] = [];
      const response = await send(
        { password: PASSWORD, code: "123456" },
        {
          // A proof of a moment ago: a password alone must not make it last.
          requireAuth: async () => ({ session: aSession(Date.now()) }),
          codeRefusal: async (proof) => {
            asked.push(proof);
            return { status };
          },
        }
      );

      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ reason: status });
      expect(await provenAt()).toBe(YESTERDAY.getTime());
      expect(asked).toEqual([
        {
          userId,
          email: credentials?.email,
          code: "123456",
          provenAt: undefined,
        },
      ]);
    }
  );

  it("does not spend a code on a wrong password", async () => {
    const response = await send(
      { password: "wrong", code: "123456" },
      {
        codeRefusal: async () => {
          throw new Error("Not to be asked");
        },
      }
    );

    expect(await response.json()).toMatchObject({ reason: "wrong-password" });
  });

  it("sends an account without a password to Google, whatever it types", async () => {
    credentials = { email: "ada@test.com", passwordHash: null };

    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "sign-in-again" });
    expect(await provenAt()).toBe(YESTERDAY.getTime());
  });

  it("has nothing to ask right after a Google sign-in", async () => {
    credentials = { email: "ada@test.com", passwordHash: null };

    const response = await send(
      {},
      { requireAuth: async () => ({ session: aSession(Date.now()) }) }
    );

    expect(response.status).toBe(200);
  });

  it("slows down after five wrong passwords, and says when to come back", async () => {
    for (let count = 0; count < 5; count++) await send({ password: "wrong" });

    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await provenAt()).toBe(YESTERDAY.getTime());
  });

  it("says that a right password could not be noted on a session without a row", async () => {
    registry = inMemorySessionStore();

    const response = await send({ password: PASSWORD });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "not-recorded" });
  });

  it.each([
    ["no body", "", 400],
    ["a password that is not text", { password: ["x"] }, 400],
    ["a field it does not know", { password: PASSWORD, userId: "x" }, 400],
    ["a huge body", { password: "x".repeat(5_000) }, 413],
  ])("refuses %s", async (_name, body, status) => {
    expect((await send(body)).status).toBe(status);
    expect(await provenAt()).toBe(YESTERDAY.getTime());
  });

  it("answers what the session check answers to a guest", async () => {
    const guest = new NextResponse(null, { status: 401 });
    const response = await send(
      { password: PASSWORD },
      { requireAuth: async () => ({ error: guest }) }
    );

    expect(response.status).toBe(401);
  });

  it("answers 500 when the database does not, and notes nothing", async () => {
    const response = await send(
      { password: PASSWORD },
      {
        sessions: {
          prove: async () => {
            throw new Error("no answer");
          },
        },
      }
    );

    expect(response.status).toBe(500);
    expect(await provenAt()).toBe(YESTERDAY.getTime());
  });
});
