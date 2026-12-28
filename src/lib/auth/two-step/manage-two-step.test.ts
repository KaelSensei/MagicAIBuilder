/** Pins how two-step is turned on and its codes renewed, on in-memory stores. */
import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  aSessionAccount,
  inMemorySessionStore,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import {
  confirmEnrolment,
  renewRecoveryCodes,
  startEnrolment,
  type TwoStepPorts,
} from "./manage-two-step";
import { recoveryCodeHash } from "./recovery-codes";
import { openSecret, secretKeyFrom, type SecretKeys } from "./secret-box";
import {
  inMemoryTwoStep,
  type InMemoryTwoStep,
} from "./testing/in-memory-two-step-store";
import { codeAt, stepAt } from "./totp";
import type { TwoStepStore } from "./two-step-store";

const NOW = new Date("2026-12-28T12:00:00.000Z");
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;
const ADA = { userId: "ada", email: "ada+deck@test.com" } as const;

function someKeys(): SecretKeys {
  const current = secretKeyFrom(randomBytes(32).toString("base64"));
  if (!current) throw new Error("Not a key");
  return { current, previous: null };
}

const KEYS = someKeys();
let registry: InMemorySessionStore;
let fake: InMemoryTwoStep;
let ports: TwoStepPorts;

beforeEach(() => {
  registry = inMemorySessionStore();
  registry.addAccount(aSessionAccount("ada"));
  fake = inMemoryTwoStep(registry);
  ports = { twoStep: fake.store, keys: KEYS, now: () => NOW };
});

/** @returns the secret of the app being added */
async function begun(): Promise<Buffer> {
  await startEnrolment(ports, ADA);
  const factor = await fake.store.factorOf("ada");
  const secret = factor && openSecret(KEYS, "ada", factor);
  if (!secret) throw new Error("No app is being added");
  return secret;
}

const confirm = (code: string, over: Partial<TwoStepPorts> = {}) =>
  confirmEnrolment(
    { ...ports, ...over },
    { userId: "ada", sid: "here", code, endOtherSessions: false, place: PLACE }
  );

const codeOf = (secret: Buffer) => codeAt(secret, stepAt(NOW));

describe("adding an app", () => {
  it("gives a key of 160 bits, as text and as an app reads it", async () => {
    const start = await startEnrolment(ports, ADA);
    if (start.status !== "ready") throw new Error(start.status);
    expect(start.key).toMatch(/^[A-Z2-7]{32}$/);
    expect(start.uri).toBe(
      `otpauth://totp/MagicAIBuilder:ada%2Bdeck%40test.com?secret=${start.key}&issuer=MagicAIBuilder&algorithm=SHA1&digits=6&period=30`
    );
    expect((await fake.store.factorOf("ada"))?.confirmedAt).toBeNull();
  });

  it("gives another key each time, and only the last one counts", async () => {
    const first = await begun();
    const second = await begun();
    expect(first).not.toEqual(second);
    expect(await confirm(codeOf(first))).toEqual({ status: "wrong-code" });
    expect(await confirm(codeOf(second))).toMatchObject({ status: "on" });
  });

  it("is not offered without a key, nor before the migration", async () => {
    const start = (over: Partial<TwoStepPorts>) =>
      startEnrolment({ ...ports, ...over }, ADA);
    const notReady: TwoStepStore = {
      ...fake.store,
      begin: async () => "not-ready",
    };
    expect(await start({ keys: null })).toEqual({ status: "not-offered" });
    expect(await start({ twoStep: notReady })).toEqual({
      status: "not-offered",
    });
  });
});

describe("the first code", () => {
  it("turns two-step on, spends itself and gives ten codes", async () => {
    const secret = await begun();
    const end = await confirm(` ${codeOf(secret)} `);
    if (end.status !== "on") throw new Error(end.status);
    expect(end.recoveryCodes).toHaveLength(10);
    expect(fake.codes().map(({ codeHash }) => codeHash)).toEqual(
      end.recoveryCodes.map(recoveryCodeHash)
    );
    expect(fake.factors().get("ada")).toMatchObject({
      confirmedAt: NOW,
      lastAcceptedStep: stepAt(NOW),
    });
    expect(await startEnrolment(ports, ADA)).toEqual({ status: "already-on" });
    expect(await confirm(codeOf(secret))).toEqual({ status: "already-on" });
  });

  it("changes nothing when it is wrong", async () => {
    await begun();
    expect(await confirm("000000")).toEqual({ status: "wrong-code" });
    expect(fake.codes()).toEqual([]);
    expect(registry.events()).toEqual([]);
  });

  it("asks to start again without an app, or when the key changed", async () => {
    expect(await confirm("000000")).toEqual({ status: "start-again" });
    const secret = await begun();
    expect(await confirm(codeOf(secret), { keys: someKeys() })).toEqual({
      status: "start-again",
    });
    expect(await confirm(codeOf(secret), { keys: null })).toEqual({
      status: "not-offered",
    });
  });

  it("asks to start again when another page did in the meantime", async () => {
    const secret = await begun();
    const twoStep = { ...fake.store, confirm: async () => null };
    expect(await confirm(codeOf(secret), { twoStep })).toEqual({
      status: "start-again",
    });
  });
});

describe("new recovery codes", () => {
  it("void the old ones", async () => {
    await confirm(codeOf(await begun()));
    const before = fake.codes();
    const codes = await renewRecoveryCodes(ports, {
      userId: "ada",
      place: PLACE,
    });
    expect(codes).toHaveLength(10);
    expect(fake.codes()).toHaveLength(10);
    expect(fake.codes()).not.toEqual(before);
  });

  it("are for an account with two-step on", async () => {
    expect(
      await renewRecoveryCodes(ports, { userId: "ada", place: PLACE })
    ).toBeNull();
  });
});
