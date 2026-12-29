// @vitest-environment node
/**
 * What the routes of two-step sign-in answer, with the real use cases, guards,
 * password check and passkey library on in-memory stores.
 */
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  appToAddSchema,
  turnedOnSchema,
} from "@/lib/auth/account-security/security-contract";
import { startProof, checkPasskey } from "@/lib/auth/passkeys/check-passkey";
import {
  passkeyFixture,
  TEST_PLACE,
} from "@/lib/auth/passkeys/testing/passkey-fixture";
import { passwordHasher } from "@/lib/auth/password-hash";
import { aSessionAccount } from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { codeRefusal } from "@/lib/auth/two-step/code-refusal";
import { openSecret, secretKeyFrom } from "@/lib/auth/two-step/secret-box";
import {
  inMemoryTwoStep,
  type InMemoryTwoStep,
} from "@/lib/auth/two-step/testing/in-memory-two-step-store";
import { codeAt, stepAt, STEP_SECONDS } from "@/lib/auth/two-step/totp";
import {
  confirmHandler,
  renewCodesHandler,
  startHandler,
  turnOffHandler,
  type TwoStepHandlerPorts,
} from "./two-step-handlers";

const PASSWORD = "correct horse battery";
const PASSWORD_HASH = await hash(PASSWORD, 4);
const HERE = "sid-ada";
const MINUTE = 60_000;

const current = secretKeyFrom(randomBytes(32).toString("base64"));
if (!current) throw new Error("Not a key");
const KEYS = { current, previous: null };

let fixture: ReturnType<typeof passkeyFixture>;
let twoStep: InMemoryTwoStep;
let provenAt: number | undefined;
let passwordHash: string | null;
let over: Partial<TwoStepHandlerPorts>;

async function openSession(sid: string) {
  const now = fixture.ports.now();
  await fixture.registry.store.open({
    userId: "ada",
    sid,
    method: "password",
    browser: null,
    os: null,
    country: null,
    deviceId: null,
    createdAt: now,
    absoluteExpiresAt: new Date(now.getTime() + 24 * 60 * MINUTE),
    reauthenticatedAt: now,
  });
}

beforeEach(async () => {
  fixture = passkeyFixture();
  twoStep = inMemoryTwoStep(fixture.registry);
  // The fixture's clock stands still: a proof read a millisecond later would be in its future.
  provenAt = fixture.ports.now().getTime();
  passwordHash = PASSWORD_HASH;
  over = {};
  await openSession(HERE);
  await openSession("phone");
});

function ports(): TwoStepHandlerPorts {
  const { now } = fixture.ports;
  const passed = async () => {};
  return {
    twoStep: twoStep.store,
    keys: KEYS,
    now,
    requireAuth: async () => ({
      session: { user: aSessionAccount("ada"), sid: HERE, provenAt },
    }),
    admit: async () => ({ allowed: true }),
    proof: {
      credentialsOf: async () => ({ email: "ada@test.com", passwordHash }),
      hasPasskey: async () => false,
    },
    admitAttempt: async () => ({ allowed: true, passed }),
    passwordMatches: passwordHasher.matches,
    codeRefusal: (proof) =>
      codeRefusal(
        {
          twoStep: twoStep.store,
          keys: KEYS,
          log: fixture.registry.eventLog,
          now,
          admitCode: async () => ({ allowed: true, passed }),
        },
        proof,
        TEST_PLACE
      ),
    passkeyProves: async (holder, answer) =>
      (await checkPasskey(fixture.ports, {
        answer,
        purpose: { kind: "passkey-proof", holder },
        placeOf: () => TEST_PLACE,
      })) !== null,
    placeOf: () => TEST_PLACE,
    ...over,
  };
}

const asRequest = (body: unknown) =>
  new Request("http://localhost/api/user/two-step", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const start = () => startHandler(ports())();
const confirm = (body: unknown) => confirmHandler(ports())(asRequest(body));
const turnOff = (body: unknown) => turnOffHandler(ports())(asRequest(body));
const renew = () => renewCodesHandler(ports())(asRequest({}));

/** The code the player's app shows, some steps from now. */
async function appCode(drift = 0): Promise<string> {
  const factor = await twoStep.store.factorOf("ada");
  const secret = factor && openSecret(KEYS, "ada", factor);
  if (!secret) throw new Error("No app");
  return codeAt(secret, stepAt(fixture.ports.now()) + drift);
}

/** Turns two-step on and lets the first code go by. */
async function turnedOn(): Promise<readonly string[]> {
  await start();
  const response = await confirm({
    code: await appCode(),
    endOtherSessions: false,
  });
  fixture.wait(STEP_SECONDS * 1000);
  return turnedOnSchema.parse(await response.json()).recoveryCodes;
}

const isOn = async () => (await twoStep.store.statusOf("ada"))?.isOn;
const standing = () =>
  fixture.registry
    .sessions()
    .filter(({ revokedAt }) => revokedAt === null)
    .map(({ sid }) => sid);
const byCode = (code: string, password?: string) => ({
  proof: { kind: "code", code, password },
  endOtherSessions: false,
});

describe("POST /api/user/two-step", () => {
  it("gives the key and its QR code once, out of every cache, and turns nothing on", async () => {
    const response = await start();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const { key, qr } = appToAddSchema.parse(await response.json());
    expect(key).toMatch(/^[A-Z2-7]{32}$/);
    expect(qr.path).toMatch(/^M0 0h7v1h-7z/);
    expect(await isOn()).toBe(false);
  });

  it("answers 503 without the server's key, and 409 when it is on", async () => {
    over = { keys: null };
    expect((await start()).status).toBe(503);
    over = {};
    await turnedOn();
    const response = await start();
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "already-on" });
  });
});

describe("POST /api/user/two-step/confirm", () => {
  it("turns two-step on, gives ten codes and ends the other sessions", async () => {
    await start();
    const code = await appCode();
    const response = await confirm({ code, endOtherSessions: true });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const answer = turnedOnSchema.parse(await response.json());
    expect(answer.recoveryCodes).toHaveLength(10);
    expect(answer.ended).toBe(1);
    expect(standing()).toEqual([HERE]);
    expect(await isOn()).toBe(true);
  });

  it.each([
    ["422 for a wrong code", { code: "000000", endOtherSessions: true }, 422],
    ["400 without the box", { code: "000000" }, 400],
    ["400 for no body", "", 400],
  ])("answers %s, and changes nothing", async (_what, body, status) => {
    await start();
    expect((await confirm(body)).status).toBe(status);
    expect(await isOn()).toBe(false);
    expect(standing()).toEqual([HERE, "phone"]);
  });

  it("asks to start again when no app is being added", async () => {
    const response = await confirm({ code: "000000", endOtherSessions: true });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "start-again" });
  });
});

describe("POST /api/user/recovery-codes", () => {
  it("gives ten new codes, and the old ones open nothing", async () => {
    const [old = ""] = await turnedOn();
    const response = await renew();
    expect(response.status).toBe(200);
    expect((await response.json()).recoveryCodes).toHaveLength(10);
    const refused = await turnOff(byCode(old));
    expect(await refused.json()).toMatchObject({ reason: "wrong-code" });
  });

  it("answers 409 when two-step is off", async () => {
    expect((await renew()).status).toBe(409);
  });
});

describe("a session proven too long ago", () => {
  it.each([
    ["adds no app", start],
    ["turns nothing on", () => confirm({ code: "0", endOtherSessions: true })],
    ["makes no recovery codes", renew],
  ])("%s", async (_what, act) => {
    provenAt = Date.now() - 10 * MINUTE;
    const response = await act();
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      reason: "password-required",
    });
    expect(twoStep.factors().size).toBe(0);
  });
});

describe("DELETE /api/user/two-step", () => {
  it("asks for a code however recent the proof", async () => {
    await turnedOn();
    for (const [code, reason] of [
      ["", "code-required"],
      ["000000", "wrong-code"],
    ] as const) {
      const response = await turnOff(byCode(code));
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ reason });
    }
    expect(await isOn()).toBe(true);
  });

  it("turns off with a code of the app, or a recovery code", async () => {
    await turnedOn();
    const response = await turnOff({
      ...byCode(await appCode()),
      endOtherSessions: true,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ended: 1 });
    expect(await isOn()).toBe(false);
    expect(standing()).toEqual([HERE]);

    const [code = ""] = await turnedOn();
    expect((await turnOff(byCode(code))).status).toBe(200);
    expect(await isOn()).toBe(false);
  });

  it("also asks for the password when the proof is old, and takes one code for both", async () => {
    await turnedOn();
    provenAt = Date.now() - 10 * MINUTE;
    const code = await appCode();
    for (const [password, reason] of [
      [undefined, "password-required"],
      ["wrong", "wrong-password"],
    ] as const) {
      const response = await turnOff(byCode(code, password));
      expect(await response.json()).toMatchObject({ reason });
    }
    expect((await turnOff(byCode(code, PASSWORD))).status).toBe(200);
  });

  it("sends a Google account whose proof is old to Google", async () => {
    await turnedOn();
    provenAt = undefined;
    passwordHash = null;
    const response = await turnOff(byCode(await appCode()));
    expect(await response.json()).toMatchObject({ reason: "sign-in-again" });
    expect(await isOn()).toBe(true);
  });

  it("turns off with one of the account's passkeys, whatever the proof", async () => {
    await turnedOn();
    const device = await fixture.register("ada");
    provenAt = undefined;
    const options = async () => {
      const holder = { userId: "ada", sid: HERE };
      const started = await startProof(fixture.ports, holder);
      if (started.status !== "ready") throw new Error(started.status);
      return started.options;
    };
    const answerWith = (answer: unknown) =>
      turnOff({ proof: { kind: "passkey", answer }, endOtherSessions: false });

    const forged = device.get(await options(), { forged: true });
    const refused = await answerWith(forged);
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ reason: "passkey-refused" });
    expect(await isOn()).toBe(true);

    expect((await answerWith(device.get(await options()))).status).toBe(200);
    expect(await isOn()).toBe(false);
  });

  it("answers 409 when it is off already", async () => {
    const response = await turnOff(byCode("000000"));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "not-on" });
  });

  it.each([
    [
      "a proof of another kind",
      { proof: { kind: "none" }, endOtherSessions: true },
    ],
    ["no proof", { endOtherSessions: true }],
  ])("answers 400 to %s", async (_what, body) => {
    expect((await turnOff(body)).status).toBe(400);
  });
});

describe("every route", () => {
  const acts = [
    ["POST", start],
    ["confirm", () => confirm({ code: "0", endOtherSessions: true })],
    ["DELETE", () => turnOff(byCode("000000"))],
    ["recovery-codes", renew],
  ] as const;

  it.each(acts)("%s refuses a guest", async (_name, act) => {
    over = {
      requireAuth: async () => ({
        error: new NextResponse(null, { status: 401 }),
      }),
    };
    expect((await act()).status).toBe(401);
  });

  it.each(acts)("%s stops after too many requests", async (_name, act) => {
    over = { admit: async () => ({ allowed: false, retryAfterMs: 5_000 }) };
    const response = await act();
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("5");
  });

  it.each(acts)(
    "%s answers 500 when the database does not",
    async (_name, act) => {
      const down = async () => {
        throw new Error("The database is down");
      };
      over = {
        twoStep: {
          ...twoStep.store,
          begin: down,
          factorOf: down,
          renewRecoveryCodes: down,
          turnOff: down,
        },
      };
      expect((await act()).status).toBe(500);
    }
  );
});
