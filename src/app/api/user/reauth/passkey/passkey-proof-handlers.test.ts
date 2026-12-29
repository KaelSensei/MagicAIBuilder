// @vitest-environment node
/**
 * A passkey as a proof: what the two routes answer, and what the session may do
 * after, with the real use case, guard and WebAuthn library on in-memory stores.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  passkeyFixture,
  TEST_PLACE,
} from "@/lib/auth/passkeys/testing/passkey-fixture";
import type { SoftAuthenticator } from "@/lib/auth/passkeys/testing/soft-authenticator";
import { aSessionAccount } from "@/lib/auth/session-registry/testing/in-memory-session-store";
import {
  passkeyProofHandler,
  proofOptionsHandler,
  type PasskeyProofPorts,
} from "./passkey-proof-handlers";

const HERE = "sid-ada";
const YESTERDAY = new Date(Date.now() - 24 * 3_600_000);

let fixture: ReturnType<typeof passkeyFixture>;
let device: SoftAuthenticator;
let over: Partial<PasskeyProofPorts>;

beforeEach(async () => {
  fixture = passkeyFixture();
  over = {};
  await fixture.registry.store.open({
    userId: "ada",
    sid: HERE,
    method: "google",
    browser: null,
    os: null,
    country: null,
    deviceId: null,
    createdAt: YESTERDAY,
    absoluteExpiresAt: new Date(Date.now() + 3_600_000),
    reauthenticatedAt: YESTERDAY,
  });
  device = await fixture.register("ada");
});

function ports(): PasskeyProofPorts {
  return {
    ...fixture.ports,
    requireAuth: async () => ({
      session: { user: aSessionAccount("ada"), sid: HERE },
    }),
    admit: async () => ({ allowed: true }),
    sessions: fixture.registry.store,
    placeOf: () => TEST_PLACE,
    ...over,
  };
}

const askOptions = () => proofOptionsHandler(ports())();
const send = (body: unknown) =>
  passkeyProofHandler(ports())(
    new Request("http://localhost:3000/api/user/reauth/passkey", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
const optionsGiven = async () => (await (await askOptions()).json()).options;

/** When the session was last proven, in its row. */
const provenAt = () => fixture.registry.sessions()[0]?.reauthenticatedAt;

describe("POST /api/user/reauth/passkey", () => {
  it("opens ten minutes of this session with one of the account's passkeys", async () => {
    const response = await send({ answer: device.get(await optionsGiven()) });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(provenAt()).toEqual(fixture.ports.now());
  });

  it.each([
    ["a wrong signature", { forged: true }],
    ["an authenticator that was not unlocked", { userVerified: false }],
  ])("refuses %s, and notes nothing", async (_name, lies) => {
    const answer = device.get(await optionsGiven(), lies);

    const response = await send({ answer });

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ reason: "refused" });
    expect(provenAt()).toEqual(YESTERDAY);
  });

  it("takes an answer once", async () => {
    const answer = device.get(await optionsGiven());
    await send({ answer });
    expect((await send({ answer })).status).toBe(403);
  });

  it("says that a proof could not be noted on a session without a row", async () => {
    const answer = device.get(await optionsGiven());
    over = { sessions: { prove: async () => false } };

    const response = await send({ answer });

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "not-recorded" });
  });

  it.each([
    ["no body", "", 400],
    ["a field it does not know", { answer: {}, userId: "x" }, 400],
    ["a huge body", { answer: "x".repeat(20_000) }, 413],
  ])("refuses %s", async (_name, body, status) => {
    expect((await send(body)).status).toBe(status);
  });
});

describe("POST /api/user/reauth/passkey/options", () => {
  it("tells an account without a passkey that it has none", async () => {
    over = {
      requireAuth: async () => ({
        session: { user: aSessionAccount("grace"), sid: "sid-grace" },
      }),
    };
    expect((await askOptions()).status).toBe(404);
  });

  it("answers 503 where passkeys are not offered", async () => {
    over = { party: null };
    expect((await askOptions()).status).toBe(503);
  });
});

describe.each([
  ["the options", askOptions],
  ["the proof", () => send({ answer: {} })],
])("whoever asks for %s", (_name, call) => {
  it("refuses a guest, a session without a name and too many requests", async () => {
    const guest = new NextResponse(null, { status: 401 });
    over = { requireAuth: async () => ({ error: guest }) };
    expect((await call()).status).toBe(401);

    over = {
      requireAuth: async () => ({ session: { user: aSessionAccount("ada") } }),
    };
    expect((await call()).status).toBe(409);

    over = { admit: async () => ({ allowed: false, retryAfterMs: 1_000 }) };
    expect((await call()).status).toBe(429);
  });

  it("answers 500 when the database does not", async () => {
    over = {
      requireAuth: async () => {
        throw new Error("no answer");
      },
    };
    expect((await call()).status).toBe(500);
  });
});
