/**
 * What `PUT /api/user/password` answers, and what stands after it, with the
 * real use case and sign-in's real counters on in-memory stores.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import {
  inMemoryPasswordChangeStore,
  type InMemoryPasswordChangeStore,
} from "@/lib/auth/password-change/testing/in-memory-password-change-store";
import {
  inMemoryLeakedPasswords,
  silentLeakedPasswords,
} from "@/lib/auth/leaked-passwords/testing/in-memory-leaked-passwords";
import type { PasswordHasher } from "@/lib/auth/password-hasher";
import {
  aSessionAccount,
  inMemorySessionStore,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { fakePasswordHasher } from "@/lib/auth/testing/fake-password-hasher";
import { passwordHandler, type PasswordHandlerPorts } from "./password-handler";

const OLD = "old-secret";
const NEW = "correct horse battery";
const LEAKED = "known from a leak";
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;
const NOW = new Date();
const HERE = "this-session";
const PHONE = "the-phone";

let registry: InMemorySessionStore;
let changes: InMemoryPasswordChangeStore;
let hasher: PasswordHasher;
let userId: string;
let player = 0;

beforeEach(async () => {
  // An address of its own: wrong passwords are counted per address.
  player += 1;
  userId = `password-${player}`;
  registry = inMemorySessionStore();
  registry.addAccount(aSessionAccount(userId));
  hasher = fakePasswordHasher();
  changes = inMemoryPasswordChangeStore(registry);
  changes.setHash(userId, await hasher.hash(OLD));
  for (const sid of [HERE, PHONE]) {
    await registry.store.open({
      userId,
      sid,
      method: "password",
      browser: null,
      os: null,
      country: null,
      deviceId: null,
      createdAt: NOW,
      absoluteExpiresAt: new Date(NOW.getTime() + 3_600_000),
      reauthenticatedAt: NOW,
    });
  }
});

/** What the page sends when the player leaves the box ticked. */
const CHANGE = {
  currentPassword: OLD,
  newPassword: NEW,
  endOtherSessions: true,
} as const;

function send(
  body: unknown,
  ports: Partial<PasswordHandlerPorts> = {}
): Promise<NextResponse> {
  const handle = passwordHandler({
    // Signed in a moment ago: a proof that recent is still not enough.
    requireAuth: async () => ({
      session: {
        user: aSessionAccount(userId),
        sid: HERE,
        provenAt: Date.now(),
      },
    }),
    credentials: {
      credentialsOf: async (id) => ({
        email: `${id}@test.com`,
        passwordHash: changes.hashOf(id),
      }),
    },
    changes,
    admitAttempt: admitPasswordAttempt,
    codeRefusal: async () => null,
    passwordMatches: hasher.matches,
    hash: hasher.hash,
    leakedPasswords: inMemoryLeakedPasswords(OLD, LEAKED),
    placeOf: () => PLACE,
    now: Date.now,
    ...ports,
  });
  return handle(
    new Request("http://localhost/api/user/password", {
      method: "PUT",
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const opensWith = (password: string) =>
  hasher.matches(password, changes.hashOf(userId));

/** The names of the sessions that stand. */
const standing = () =>
  registry
    .sessions()
    .filter(({ revokedAt }) => revokedAt === null)
    .map(({ sid }) => sid);

async function expectNothingChanged() {
  expect(await opensWith(OLD)).toBe(true);
  expect(standing()).toEqual([HERE, PHONE]);
  expect(registry.events()).toEqual([]);
}

describe("PUT /api/user/password", () => {
  it("changes the password, ends the other sessions and keeps this one", async () => {
    const response = await send(CHANGE);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ended: 1 });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await opensWith(NEW)).toBe(true);
    expect(await opensWith(OLD)).toBe(false);
    expect(standing()).toEqual([HERE]);
    expect(registry.events()).toMatchObject([
      { userId, type: "session-ended" },
      { userId, type: "password-changed", method: null, ...PLACE },
    ]);
  });

  it("keeps the other sessions when the player says so", async () => {
    const response = await send({ ...CHANGE, endOtherSessions: false });

    expect(await response.json()).toEqual({ ended: 0 });
    expect(await opensWith(NEW)).toBe(true);
    expect(standing()).toEqual([HERE, PHONE]);
  });

  it("asks for the current password, however recent the last proof", async () => {
    const response = await send({ ...CHANGE, currentPassword: "wrong" });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "wrong-password" });
    await expectNothingChanged();
  });

  it("shares sign-in's counters: after five wrong passwords, the right one waits", async () => {
    const request = new Request("http://localhost/api/auth/callback");
    for (let count = 0; count < 5; count++) {
      await admitPasswordAttempt(`${userId}@test.com`, request);
    }

    const response = await send(CHANGE);

    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
    await expectNothingChanged();
  });

  it("tells an account without a password that it has none", async () => {
    changes.setHash(userId, null);

    const response = await send(CHANGE);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "no-password" });
    expect(changes.hashOf(userId)).toBeNull();
    expect(standing()).toEqual([HERE, PHONE]);
  });

  it("makes one change of two sent at once, and says so to the other", async () => {
    const [one, two] = await Promise.all([
      send(CHANGE),
      send({ ...CHANGE, newPassword: "another long password" }),
    ]);

    expect([one.status, two.status].toSorted()).toEqual([200, 409]);
    const refused = one.status === 409 ? one : two;
    expect(await refused.json()).toMatchObject({ reason: "changed-meanwhile" });
    const kept = one.status === 200 ? NEW : "another long password";
    expect(await opensWith(kept)).toBe(true);
    expect(standing()).toEqual([HERE]);
  });

  it.each([11, 129])(
    "refuses a new password of %i characters",
    async (length) => {
      const response = await send({
        ...CHANGE,
        newPassword: "x".repeat(length),
      });

      expect(response.status).toBe(400);
      await expectNothingChanged();
    }
  );

  it("changes nothing until the second step is passed", async () => {
    const asked: unknown[] = [];
    const response = await send(
      { ...CHANGE, code: "123456" },
      {
        codeRefusal: async (proof) => {
          asked.push(proof);
          return { status: "wrong-code" };
        },
      }
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "wrong-code" });
    // The proof of a moment ago goes with it: it took a code, which it spares.
    expect(asked).toMatchObject([
      { userId, code: "123456", provenAt: expect.any(Number) },
    ]);
    await expectNothingChanged();
  });

  it.each([
    [{ currentPassword: "wrong" }, "wrong-password"],
    [{ newPassword: LEAKED }, "leaked-password"],
  ])("spends no code on a change it refuses: %j", async (over, reason) => {
    const response = await send(
      { ...CHANGE, ...over, code: "123456" },
      {
        codeRefusal: async () => {
          throw new Error("Not to be asked");
        },
      }
    );

    expect(await response.json()).toMatchObject({ reason });
  });

  // I-61 requirement 5.3.
  it("refuses a new password known from a leak", async () => {
    const response = await send({ ...CHANGE, newPassword: LEAKED });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ reason: "leaked-password" });
    await expectNothingChanged();
  });

  it("asks nobody about the new password before the current one is right", async () => {
    const response = await send(
      { ...CHANGE, currentPassword: "wrong", newPassword: LEAKED },
      { leakedPasswords: silentLeakedPasswords }
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "wrong-password" });
  });

  it("takes the longest passwords there are", async () => {
    const longest = "\u{1F600}".repeat(128);
    changes.setHash(userId, await hasher.hash(longest));

    const response = await send({
      ...CHANGE,
      currentPassword: longest,
      newPassword: "\u{1F603}".repeat(128),
    });

    expect(response.status).toBe(200);
  });

  it.each([
    ["no body", "", 400],
    ["no current password", { ...CHANGE, currentPassword: undefined }, 400],
    [
      "no choice for the sessions",
      { ...CHANGE, endOtherSessions: undefined },
      400,
    ],
    ["a field it does not know", { ...CHANGE, userId: "x" }, 400],
    ["a huge body", { ...CHANGE, currentPassword: "x".repeat(5_000) }, 413],
  ])("refuses %s", async (_name, body, status) => {
    const response = await send(body);

    expect(response.status).toBe(status);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expectNothingChanged();
  });

  it("answers what the session check answers to a guest", async () => {
    const guest = new NextResponse(null, { status: 401 });

    const response = await send(CHANGE, {
      requireAuth: async () => ({ error: guest }),
    });

    expect(response.status).toBe(401);
    await expectNothingChanged();
  });

  it("refuses a caller whose session has no name: none could be spared", async () => {
    const response = await send(CHANGE, {
      requireAuth: async () => ({
        session: { user: aSessionAccount(userId) },
      }),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "sign-in-again" });
    await expectNothingChanged();
  });

  it("answers 500 when the change cannot be stored", async () => {
    const response = await send(CHANGE, {
      changes: {
        store: async () => {
          throw new Error("no answer");
        },
      },
    });

    expect(response.status).toBe(500);
    await expectNothingChanged();
  });
});
