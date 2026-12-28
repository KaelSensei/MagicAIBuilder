/**
 * Settings → Security behind its three routes: what a player sees of their
 * sessions, and what ending them does, with the real use cases and guard on
 * in-memory stores.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  securityHandler,
  type SecurityHandlerPorts,
} from "@/app/api/user/security/security-handler";
import { accountSecuritySchema } from "@/lib/auth/account-security/security-contract";
import { EVENT_RETENTION_MS } from "@/lib/auth/security-log/security-log";
import {
  inMemoryPasskeyStore,
  type InMemoryPasskeyStore,
} from "@/lib/auth/passkeys/testing/in-memory-passkey-store";
import {
  aPasskey,
  WAYS,
} from "@/lib/auth/passkeys/testing/passkey-store-contract";
import type { NewSession } from "@/lib/auth/session-registry/session-store";
import {
  aSessionAccount,
  inMemorySessionStore,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import {
  endOneHandler,
  endOthersHandler,
  type EndSessionPorts,
} from "./end-session-handlers";

const MINUTE = 60_000;
const OPENED = new Date(Date.now() - 60 * MINUTE);

let registry: InMemorySessionStore;
let passkeys: InMemoryPasskeyStore;
/** When Ada last proved to be there. */
let provenAt: number | undefined;
let passwordHash: string | null;

function open(userId: string, name: string, place: Partial<NewSession> = {}) {
  return registry.store.open({
    userId,
    sid: `sid-${name}`,
    deviceId: `device-${name}`,
    method: "password",
    browser: "firefox",
    os: "windows",
    country: "FR",
    createdAt: OPENED,
    absoluteExpiresAt: new Date(Date.now() + 1000 * MINUTE),
    reauthenticatedAt: OPENED,
    ...place,
  });
}

beforeEach(async () => {
  registry = inMemorySessionStore();
  passkeys = inMemoryPasskeyStore(registry);
  provenAt = Date.now();
  passwordHash = "a hash";
  for (const id of ["ada", "grace"]) {
    registry.addAccount(aSessionAccount(id));
  }
  await open("ada", "phone", { browser: null, os: null, country: null });
  await open("ada", "laptop");
  await open("grace", "laptop-of-grace");
});

/** The routes as the laptop of a signed-in Ada calls them. */
function ports(): EndSessionPorts {
  return {
    requireAuth: async () => ({
      session: { user: aSessionAccount("ada"), sid: "sid-laptop", provenAt },
    }),
    proof: {
      credentialsOf: async () => ({ email: "ada@test.com", passwordHash }),
      hasPasskey: async () => false,
    },
    sessions: registry.store,
    now: () => new Date(),
  };
}

const readSecurity = (over: Partial<SecurityHandlerPorts> = {}) =>
  securityHandler({
    ...ports(),
    sessions: registry.store,
    log: registry.eventLog,
    passkeys,
    passkeysOffered: true,
    twoStep: { statusOf: async () => null },
    twoStepOffered: true,
    ...over,
  })();

const endOne = (id: string) =>
  endOneHandler(ports())(new Request("http://localhost"), {
    params: Promise.resolve({ id }),
  });

const endOthers = () => endOthersHandler(ports())();

function rowOf(sid: string): string {
  return registry.sessions().find((row) => row.sid === sid)?.id ?? "no row";
}

/** The names of the sessions that stand. */
function standing(): string[] {
  return registry
    .sessions()
    .filter(({ revokedAt }) => revokedAt === null)
    .map(({ sid }) => sid);
}

const EVERYONE = ["sid-phone", "sid-laptop", "sid-laptop-of-grace"];

describe("GET /api/user/security", () => {
  it("lists the player's own sessions, this one first, and what is unknown as null", async () => {
    const response = await readSecurity();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const { sessions } = accountSecuritySchema.parse(await response.json());
    expect(sessions).toMatchObject([
      { isCurrent: true, browser: "firefox", os: "windows", country: "FR" },
      { isCurrent: false, browser: null, os: null, country: null },
    ]);
  });

  it("names neither a session nor a browser", async () => {
    await registry.store.endOthers(
      { userId: "ada", sid: "sid-laptop" },
      new Date()
    );
    const answer = await (await readSecurity()).text();

    expect(answer).toContain("session-ended");
    expect(answer).not.toContain("sid-");
    expect(answer).not.toContain("device-");
  });

  it("shows the last 90 days of the player's log", async () => {
    const recent = new Date(Date.now() - EVENT_RETENTION_MS + MINUTE);
    const event = {
      type: "sign-in",
      method: "google",
      browser: null,
      os: null,
      country: null,
    } as const;
    const { eventLog } = registry;
    await eventLog.record("ada", { ...event, at: recent });
    await eventLog.record("ada", {
      ...event,
      at: new Date(recent.getTime() - 2 * MINUTE),
    });
    await eventLog.record("grace", { ...event, at: recent });

    expect(await (await readSecurity()).json()).toMatchObject({
      events: [{ ...event, at: recent.toISOString() }],
    });
  });

  // I-61 requirement 3.6.
  it("lists the player's own passkeys and what else opens the account, but no key", async () => {
    passkeys.setAccount("ada", WAYS.password);
    passkeys.setAccount("grace", WAYS.none);
    const mine = aPasskey("ada", { backedUp: true });
    for (const one of [mine, aPasskey("grace")]) await passkeys.add(one);

    const answer = await readSecurity();

    const text = await answer.clone().text();
    expect(accountSecuritySchema.parse(await answer.json()).waysIn).toEqual({
      passkeys: [
        {
          id: passkeys.rows()[0]?.id,
          name: "Laptop",
          backedUp: true,
          createdAt: mine.at.toISOString(),
          lastUsedAt: null,
        },
      ],
      hasPassword: true,
      hasGoogle: false,
    });
    expect(text).not.toContain(mine.credentialId);
    expect(text).not.toContain("publicKey");
  });

  // I-61 requirement 4.3.
  it.each([
    [{ isOn: true, recoveryCodesLeft: 9 }, false],
    [{ isOn: false, recoveryCodesLeft: 0 }, true],
  ])(
    "tells two-step sign-in %j, and whether the server can check an app",
    async (status, twoStepOffered) => {
      const twoStep = {
        statusOf: async (userId: string) => (userId === "ada" ? status : null),
      };

      const answer = await readSecurity({ twoStep, twoStepOffered });

      const { twoStep: told } = accountSecuritySchema.parse(
        await answer.json()
      );
      expect(told).toEqual({ ...status, isOffered: twoStepOffered });
    }
  );

  it("tells nothing of two-step before its tables", async () => {
    expect(await (await readSecurity()).json()).toMatchObject({
      twoStep: null,
    });
  });

  it("still says what opens the account where passkeys are not offered", async () => {
    passkeys.setAccount("ada", WAYS.google);
    const answer = await readSecurity({ passkeysOffered: false });

    expect(await answer.json()).toMatchObject({
      waysIn: { hasGoogle: true, hasPassword: false },
      passkeysOffered: false,
    });
  });

  it("needs no proof, and refuses a guest", async () => {
    provenAt = undefined;
    expect((await readSecurity()).status).toBe(200);

    const guest = new NextResponse(null, { status: 401 });
    const requireAuth = async () => ({ error: guest });
    expect((await readSecurity({ requireAuth })).status).toBe(401);
  });

  it("answers 500 when the database does not", async () => {
    const requireAuth = async () => {
      throw new Error("no answer");
    };

    expect((await readSecurity({ requireAuth })).status).toBe(500);
  });
});

describe("DELETE /api/user/sessions/:id", () => {
  it("ends that session and no other", async () => {
    const response = await endOne(rowOf("sid-phone"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ended: 1 });
    expect(standing()).toEqual(["sid-laptop", "sid-laptop-of-grace"]);
    expect(registry.events()).toMatchObject([
      { userId: "ada", type: "session-ended", browser: null },
    ]);
  });

  it("answers alike for another player's session, an unknown one, this one and an odd id", async () => {
    const answers = [];
    for (const id of [
      rowOf("sid-laptop-of-grace"),
      "unknown",
      rowOf("sid-laptop"),
      "\u0000",
      "x".repeat(500),
    ]) {
      const response = await endOne(id);
      answers.push([response.status, await response.json()]);
    }

    const [first] = answers;
    expect(first).toEqual([404, { error: "Session not found" }]);
    expect(answers).toEqual(answers.map(() => first));
    expect(standing()).toEqual(EVERYONE);
  });
});

describe("POST /api/user/sessions/revoke-others", () => {
  it("keeps the session that asks and other players', and says how many ended", async () => {
    await open("ada", "library");

    expect(await (await endOthers()).json()).toEqual({ ended: 2 });
    expect(standing()).toEqual(["sid-laptop", "sid-laptop-of-grace"]);
    expect(await (await endOthers()).json()).toEqual({ ended: 0 });
  });
});

describe.each([
  ["one", () => endOne(rowOf("sid-phone"))],
  ["all the others", endOthers],
])("ending %s", (_name, end) => {
  it.each([
    ["a hash", "password-required"],
    [null, "sign-in-again"],
  ])(
    "asks for a proof when the last is too old, by what the account has",
    async (hash, reason) => {
      passwordHash = hash;
      provenAt = Date.now() - 10 * MINUTE;

      const response = await end();

      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ reason });
      expect(standing()).toEqual(EVERYONE);
    }
  );

  it("answers 500 and ends nothing when the database fails", async () => {
    registry = {
      ...registry,
      store: {
        ...registry.store,
        endOthers: async () => {
          throw new Error("no answer");
        },
      },
    };

    expect((await end()).status).toBe(500);
    expect(standing()).toEqual(EVERYONE);
  });
});
