// @vitest-environment node
/**
 * What the routes of a player's own passkeys answer, and what stands after,
 * with the real use cases, guard and WebAuthn library on in-memory stores.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  add,
  aPasskey,
  WAYS,
} from "@/lib/auth/passkeys/testing/passkey-store-contract";
import {
  passkeyFixture,
  TEST_PLACE,
} from "@/lib/auth/passkeys/testing/passkey-fixture";
import { softAuthenticator } from "@/lib/auth/passkeys/testing/soft-authenticator";
import { PROOF_LASTS_MS } from "@/lib/auth/recent-proof";
import { aSessionAccount } from "@/lib/auth/session-registry/testing/in-memory-session-store";
import {
  addPasskeyHandler,
  creationOptionsHandler,
  removePasskeyHandler,
  renamePasskeyHandler,
  type PasskeyHandlerPorts,
} from "./passkey-handlers";

const HERE = "sid-ada";
const PHONE = "ada-phone";
const OLD_PROOF = Date.now() - PROOF_LASTS_MS;

let fixture: ReturnType<typeof passkeyFixture>;
/** When Ada last proved to be there. */
let provenAt: number;
let over: Partial<PasskeyHandlerPorts>;

beforeEach(async () => {
  fixture = passkeyFixture();
  provenAt = Date.now();
  over = {};
  for (const sid of [HERE, PHONE]) {
    await fixture.registry.store.open({
      userId: "ada",
      sid,
      method: "password",
      browser: null,
      os: null,
      country: null,
      deviceId: null,
      createdAt: new Date(),
      absoluteExpiresAt: new Date(Date.now() + 3_600_000),
      reauthenticatedAt: null,
    });
  }
});

/** The routes as a signed-in Ada calls them. */
function ports(): PasskeyHandlerPorts {
  return {
    ...fixture.ports,
    requireAuth: async () => ({
      session: { user: aSessionAccount("ada"), sid: HERE, provenAt },
    }),
    admit: async () => ({ allowed: true }),
    proof: {
      credentialsOf: async () => ({
        email: "ada@test.com",
        passwordHash: "a hash",
      }),
      hasPasskey: async (id) =>
        (await fixture.passkeys.credentialsOf(id)).length > 0,
    },
    placeOf: () => TEST_PLACE,
    ...over,
  };
}

function sending(method: string, body: unknown): Request {
  return new Request("http://localhost:3000/api/user/passkeys", {
    method,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
const naming = (id: string) => ({ params: Promise.resolve({ id }) });

const askOptions = () => creationOptionsHandler(ports())();
const send = (body: unknown) =>
  addPasskeyHandler(ports())(sending("POST", body));
const rename = (id: string, body: unknown) =>
  renamePasskeyHandler(ports())(sending("PATCH", body), naming(id));
const remove = (id: string, body: unknown = { endOtherSessions: true }) =>
  removePasskeyHandler(ports())(sending("DELETE", body), naming(id));

/** What a browser would answer to the options this session is given. */
async function anAnswer() {
  return softAuthenticator().create(
    await fixture.creationFor({ userId: "ada", sid: HERE })
  );
}

const names = () => fixture.passkeys.rows().map(({ name }) => name);
/** The names of Ada's sessions that stand. */
const standing = () =>
  fixture.registry
    .sessions()
    .filter(({ revokedAt }) => revokedAt === null)
    .map(({ sid }) => sid);
const keep = (userId = "ada") => add(fixture, aPasskey(userId));

describe("adding a passkey", () => {
  it("gives the browser its options, then keeps the passkey it made", async () => {
    const asked = await askOptions();
    expect(asked.status).toBe(200);
    const { options } = await asked.json();

    const response = await send({
      answer: softAuthenticator().create(options),
      name: "  Ada’s phone ",
    });

    expect(response.status).toBe(201);
    const [row] = fixture.passkeys.rows();
    expect(await response.json()).toEqual({ id: row?.id, name: "Ada’s phone" });
    expect(row).toMatchObject({ userId: "ada", name: "Ada’s phone" });
  });

  // A stolen session must not be enough to add a way in.
  it("asks for a recent proof before it sends a challenge", async () => {
    provenAt = OLD_PROOF;

    const response = await askOptions();

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      reason: "password-required",
      passkey: false,
    });
    expect(fixture.ports.challenges.waiting()).toEqual([]);
  });

  it("takes a passkey made while the ten minutes ran out", async () => {
    const answer = await anAnswer();
    provenAt = OLD_PROOF;

    expect((await send({ answer, name: "Laptop" })).status).toBe(201);
  });

  it("refuses an answer that is not right, or shown twice", async () => {
    const answer = await anAnswer();
    expect((await send({ answer, name: "Laptop" })).status).toBe(201);

    const again = await send({ answer, name: "Laptop" });

    expect(again.status).toBe(422);
    expect(await again.json()).toMatchObject({ reason: "refused" });
    expect(names()).toEqual(["Laptop"]);
  });

  it("says when the account has all the passkeys it may", async () => {
    for (let kept = 0; kept < 20; kept += 1) await keep();

    const response = await askOptions();

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "too-many" });
  });

  it("answers 503 where passkeys are not offered", async () => {
    over = { party: null };
    expect((await askOptions()).status).toBe(503);
  });

  it.each([
    ["no body", "", 400],
    ["an empty name", { answer: {}, name: "  " }, 400],
    ["a name of 61 characters", { answer: {}, name: "x".repeat(61) }, 400],
    ["a name PostgreSQL cannot hold", { answer: {}, name: "a\u0000" }, 400],
    ["a field it does not know", { answer: {}, name: "x", userId: "x" }, 400],
    ["a huge body", { answer: "x".repeat(20_000), name: "x" }, 413],
  ])("refuses %s", async (_name, body, status) => {
    expect((await send(body)).status).toBe(status);
    expect(names()).toEqual([]);
  });
});

describe("renaming a passkey", () => {
  it("needs no proof, and touches the player's own only", async () => {
    provenAt = OLD_PROOF;
    const own = await keep();
    const other = await keep("grace");

    const response = await rename(own, { name: "Phone" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: own, name: "Phone" });
    expect((await rename(other, { name: "Mine" })).status).toBe(404);
    expect((await rename("\u0000", { name: "Mine" })).status).toBe(404);
    expect((await rename(own, { name: "" })).status).toBe(400);
    expect(names()).toEqual(["Phone", "Laptop"]);
  });
});

describe("removing a passkey", () => {
  it("ends the other sessions when asked, and says how many", async () => {
    const response = await remove(await keep());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ended: 1 });
    expect(names()).toEqual([]);
    expect(standing()).toEqual([HERE]);
    expect(fixture.registry.events()).toMatchObject([
      { type: "passkey-added" },
      { type: "session-ended" },
      { type: "passkey-removed", ...TEST_PLACE },
    ]);
  });

  it("keeps the other sessions when the player says so", async () => {
    const response = await remove(await keep(), { endOtherSessions: false });

    expect(await response.json()).toEqual({ ended: 0 });
    expect(standing()).toEqual([HERE, PHONE]);
  });

  it("asks for a recent proof, which a passkey can give", async () => {
    const id = await keep();
    provenAt = OLD_PROOF;

    const response = await remove(id);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      reason: "password-required",
      passkey: true,
    });
    expect(names()).toEqual(["Laptop"]);
  });

  // I-61 requirement 7.5.
  it("refuses the last way in, and leaves everything", async () => {
    fixture.passkeys.setAccount("ada", WAYS.none);
    const id = await keep();

    const response = await remove(id);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ reason: "last-way-in" });
    expect(names()).toEqual(["Laptop"]);
    expect(standing()).toEqual([HERE, PHONE]);
  });

  it("answers alike for another player's passkey, an unknown one and an odd id", async () => {
    const other = await keep("grace");

    for (const id of [other, "unknown", "\u0000", "x".repeat(500)]) {
      const response = await remove(id);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "Passkey not found" });
    }
    expect(names()).toEqual(["Laptop"]);
  });

  it("wants to be told what to do with the other sessions", async () => {
    expect((await remove(await keep(), {})).status).toBe(400);
    expect(names()).toEqual(["Laptop"]);
  });
});

describe.each([
  ["the options", askOptions],
  ["the passkey", async () => send({ answer: {}, name: "x" })],
  ["the name", async () => rename("any", { name: "x" })],
  ["the removal", async () => remove("any")],
])("whatever is asked: %s", (_name, call) => {
  it("refuses a guest, and a session without a name", async () => {
    const guest = new NextResponse(null, { status: 401 });
    over = { requireAuth: async () => ({ error: guest }) };
    expect((await call()).status).toBe(401);

    over = {
      requireAuth: async () => ({ session: { user: aSessionAccount("ada") } }),
    };
    expect((await call()).status).toBe(403);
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

describe.each([
  ["the options", askOptions],
  ["the passkey", async () => send({ answer: await anAnswer(), name: "x" })],
  ["the name", async () => rename(await keep(), { name: "x" })],
])("too many requests for %s", (_name, call) => {
  it("answers 429, and says when to come back", async () => {
    over = { admit: async () => ({ allowed: false, retryAfterMs: 61_000 }) };

    const response = await call();

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("61");
  });
});
