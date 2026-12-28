/**
 * Pins when a password given again also needs a code, on in-memory stores: the
 * handlers of the settings share this one check.
 */
import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  aSessionAccount,
  inMemorySessionStore,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import {
  codeRefusal,
  type CodeProof,
  type CodeRefusalPorts,
} from "./code-refusal";
import { recoveryCodeHash } from "./recovery-codes";
import {
  openSecret,
  sealSecret,
  secretKeyFrom,
  type SecretKeys,
} from "./secret-box";
import {
  inMemoryTwoStep,
  type InMemoryTwoStep,
} from "./testing/in-memory-two-step-store";
import { codeAt, stepAt } from "./totp";

const SECRET = randomBytes(20);
const RECOVERY_CODE = "0123AB-CDEFGH-JKMNPQ-RSTVWX";
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;
const TURNED_ON = new Date("2026-12-28T10:00:00.000Z");
const NOW = new Date("2026-12-28T12:00:00.000Z");
const MINUTE = 60_000;

function someKeys(): SecretKeys {
  const current = secretKeyFrom(randomBytes(32).toString("base64"));
  if (!current) throw new Error("Not a key");
  return { current, previous: null };
}

const KEYS = someKeys();
const RIGHT_CODE = codeAt(SECRET, stepAt(NOW));

let registry: InMemorySessionStore;
let twoStep: InMemoryTwoStep;

beforeEach(() => {
  registry = inMemorySessionStore();
  registry.addAccount(aSessionAccount("ada"));
  twoStep = inMemoryTwoStep(registry);
});

async function turnOn(): Promise<void> {
  const sealed = sealSecret(KEYS, "ada", SECRET);
  await twoStep.store.begin("ada", sealed, TURNED_ON);
  await twoStep.store.confirm({
    userId: "ada",
    sid: "here",
    secretCiphertext: sealed.secretCiphertext,
    step: stepAt(TURNED_ON),
    codeHashes: [recoveryCodeHash(RECOVERY_CODE) ?? ""],
    endOtherSessions: false,
    place: PLACE,
    at: TURNED_ON,
  });
}

function ask(
  proof: Partial<CodeProof> = {},
  ports: Partial<CodeRefusalPorts> = {}
) {
  return codeRefusal(
    {
      twoStep: twoStep.store,
      keys: KEYS,
      log: registry.eventLog,
      now: () => NOW,
      admitCode: async () => ({ allowed: true, passed: async () => {} }),
      ...ports,
    },
    { userId: "ada", email: "ada@test.com", ...proof },
    PLACE
  );
}

const typesOf = () => registry.events().map(({ type }) => type);

describe("a password given again", () => {
  it("needs no code without two-step", async () => {
    expect(await ask()).toBeNull();
    const sealed = sealSecret(KEYS, "ada", SECRET);
    await twoStep.store.begin("ada", sealed, TURNED_ON);
    expect(await ask()).toBeNull();
  });

  it.each([undefined, "", "  "])(
    "asks for the code when given %j",
    async (code) => {
      await turnOn();
      expect(await ask({ code })).toEqual({ status: "code-required" });
      expect(typesOf()).toEqual(["two-step-on"]);
    }
  );

  it("takes a code of the app once, spaces or not", async () => {
    await turnOn();
    const code = `${RIGHT_CODE.slice(0, 3)} ${RIGHT_CODE.slice(3)}`;
    expect(await ask({ code })).toBeNull();
    expect(await ask({ code })).toEqual({ status: "wrong-code" });
  });

  it("takes a recovery code once, whatever the server's keys", async () => {
    await turnOn();
    expect(await ask({ code: RECOVERY_CODE }, { keys: null })).toBeNull();
    expect(await ask({ code: RECOVERY_CODE })).toEqual({
      status: "wrong-code",
    });
  });

  it("logs a wrong code with its place", async () => {
    await turnOn();
    expect(await ask({ code: "000000" })).toEqual({ status: "wrong-code" });
    expect(registry.events().at(-1)).toEqual({
      userId: "ada",
      type: "second-step-failed",
      method: null,
      ...PLACE,
      at: NOW,
    });
  });

  it("says when the server cannot check the app's codes, and counts nothing", async () => {
    await turnOn();
    const admitCode = async () => {
      throw new Error("Not to be counted");
    };
    for (const keys of [null, someKeys()]) {
      expect(await ask({ code: RIGHT_CODE }, { keys, admitCode })).toEqual({
        status: "codes-unavailable",
      });
    }
  });

  it("is refused with the time to wait after too many", async () => {
    await turnOn();
    const admitCode = async () =>
      ({ allowed: false, retryAfterMs: 15_000 }) as const;
    expect(await ask({ code: RIGHT_CODE }, { admitCode })).toEqual({
      status: "too-many-attempts",
      retryAfterMs: 15_000,
    });
    expect(typesOf()).toEqual(["two-step-on"]);
  });
});

describe("a recent proof", () => {
  const since = (ms: number) => ({ provenAt: NOW.getTime() - ms });

  it("spares the code for ten minutes", async () => {
    await turnOn();
    expect(await ask(since(10 * MINUTE - 1))).toBeNull();
    expect(await ask(since(10 * MINUTE))).toEqual({ status: "code-required" });
  });

  it("does not when it is from before two-step was turned on", async () => {
    await turnOn();
    const justBefore = new Date(TURNED_ON.getTime() + MINUTE);
    const proof = { provenAt: TURNED_ON.getTime() - 1 };
    expect(await ask(proof, { now: () => justBefore })).toEqual({
      status: "code-required",
    });
  });
});

describe("changing the server's key", () => {
  it("closes the secret with the new one at the next code", async () => {
    await turnOn();
    const keys = { ...someKeys(), previous: KEYS.current };
    expect(await ask({ code: RIGHT_CODE }, { keys })).toBeNull();
    const factor = await twoStep.store.factorOf("ada");
    expect(factor?.keyId).toBe(keys.current.id);
    const onlyNew = { ...keys, previous: null };
    expect(factor && openSecret(onlyNew, "ada", factor)).toEqual(SECRET);
  });
});
