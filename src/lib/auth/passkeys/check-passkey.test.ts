// @vitest-environment node
/**
 * Who a passkey lets in, to sign in or as a proof. The WebAuthn library, the
 * stores' rules and the signatures are real.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { CHALLENGE_LASTS_MS, type ChallengePurpose } from "./challenge";
import {
  checkPasskey,
  startProof,
  startSignIn,
  type CheckStart,
} from "./check-passkey";
import { aRemoval } from "./testing/passkey-store-contract";
import { passkeyFixture, TEST_PLACE } from "./testing/passkey-fixture";
import { softAuthenticator, type Lies } from "./testing/soft-authenticator";

const SIGN_IN = { kind: "passkey-sign-in", holder: null } as const;
const ADA = { userId: "ada", sid: "ada-laptop" };
const PROOF = { kind: "passkey-proof", holder: ADA } as const;

let fixture: ReturnType<typeof passkeyFixture>;
beforeEach(() => {
  fixture = passkeyFixture();
});

function optionsOf(start: CheckStart) {
  if (start.status !== "ready") throw new Error(start.status);
  return start.options;
}
const signInOptions = async () => optionsOf(await startSignIn(fixture.ports));
const proofOptions = async () =>
  optionsOf(await startProof(fixture.ports, ADA));

const check = (answer: unknown, purpose: ChallengePurpose = SIGN_IN) =>
  checkPasskey(fixture.ports, { answer, purpose, placeOf: () => TEST_PLACE });

describe("startSignIn", () => {
  it("names no credential, whoever has an account", async () => {
    const before = await signInOptions();
    await fixture.register("ada");
    const after = await signInOptions();

    const { challenge: _one, ...asked } = before;
    const { challenge: _other, ...askedAgain } = after;
    expect(askedAgain).toEqual(asked);
    expect(asked).toMatchObject({
      rpId: "localhost",
      userVerification: "required",
      allowCredentials: [],
    });
    expect(after.challenge).not.toBe(before.challenge);
  });

  it("is not available without an address of the site's own, nor before the migration", async () => {
    const { ports } = fixture;
    const challenges = { ...ports.challenges, issue: async () => false };
    const unavailable = { status: "unavailable" };

    expect(await startSignIn({ ...ports, party: null })).toEqual(unavailable);
    expect(await startSignIn({ ...ports, challenges })).toEqual(unavailable);
  });
});

describe("signing in", () => {
  it("lets the owner in and notes the use", async () => {
    const device = await fixture.register("ada");
    const answer = device.get(await signInOptions(), {
      counter: 3,
      backedUp: false,
    });

    expect(await check(answer)).toEqual({
      id: "ada",
      name: "Ada",
      email: "ada@test.com",
      image: null,
    });
    expect(fixture.passkeys.rows()).toMatchObject([
      { counter: 3, backedUp: false, lastUsedAt: fixture.ports.now() },
    ]);
  });

  it("lets in, each time, an authenticator that never counts", async () => {
    const device = await fixture.register("ada");
    expect(await check(device.get(await signInOptions()))).not.toBeNull();
    expect(await check(device.get(await signInOptions()))).not.toBeNull();
  });

  it.each<[string, Lies]>([
    ["for another site", { origin: "https://evil.test" }],
    ["by an authenticator of another domain", { rpId: "evil.test" }],
    ["without unlocking the authenticator", { userVerified: false }],
    ["with another key", { forged: true }],
    ["for a challenge never sent", { challenge: "bmV2ZXIgc2VudA" }],
    ["under another account", { userHandle: "Z3JhY2U" }],
    ["under no account", { userHandle: "" }],
  ])("refuses a signature made %s, and notes nothing", async (_name, lies) => {
    const device = await fixture.register("ada");
    const answer = device.get(await signInOptions(), { counter: 1, ...lies });

    expect(await check(answer)).toBeNull();
    expect(fixture.passkeys.rows()).toMatchObject([
      { counter: 0, lastUsedAt: null },
    ]);
    expect(fixture.registry.events()).toHaveLength(1);
  });

  it("refuses a credential nobody registered as it does a wrong one", async () => {
    const device = softAuthenticator();
    device.create(await fixture.creationFor(ADA));

    expect(await check(device.get(await signInOptions()))).toBeNull();
  });

  it("refuses a passkey that was removed", async () => {
    const device = await fixture.register("ada");
    const [row] = fixture.passkeys.rows();
    await fixture.passkeys.remove(aRemoval("ada", row?.id ?? ""));

    expect(await check(device.get(await signInOptions()))).toBeNull();
  });

  // I-61 requirement 3.3.
  it.each([4, 5, 0])(
    "refuses a counter that goes from 5 to %i, and tells the owner",
    async (counter) => {
      const device = await fixture.register("ada", 5);

      const answer = device.get(await signInOptions(), { counter });

      expect(await check(answer)).toBeNull();
      expect(fixture.registry.events().at(-1)).toMatchObject({
        userId: "ada",
        type: "passkey-refused",
        method: null,
        ...TEST_PLACE,
      });
      expect(fixture.passkeys.rows()).toMatchObject([{ counter: 5 }]);
    }
  );

  it("does not tell the owner of a counter nobody signed", async () => {
    const device = await fixture.register("ada", 5);
    const answer = device.get(await signInOptions(), {
      counter: 1,
      forged: true,
    });

    expect(await check(answer)).toBeNull();
    expect(fixture.registry.events()).toHaveLength(1);
  });

  it("takes an answer once, for two sent at once too", async () => {
    const device = await fixture.register("ada");
    const answer = device.get(await signInOptions());

    const owners = await Promise.all([check(answer), check(answer)]);

    expect(owners.filter((owner) => owner !== null)).toHaveLength(1);
    expect(await check(answer)).toBeNull();
  });

  it("spends the challenge of a wrong answer", async () => {
    const device = await fixture.register("ada");
    const options = await signInOptions();

    expect(await check(device.get(options, { forged: true }))).toBeNull();
    expect(await check(device.get(options))).toBeNull();
  });

  it("spends the challenge of an answer that has no signature", async () => {
    const device = await fixture.register("ada");
    const options = await signInOptions();
    const { response } = device.get(options);
    const { clientDataJSON } = response;

    expect(await check({ response: { clientDataJSON } })).toBeNull();
    expect(await check(device.get(options))).toBeNull();
  });

  it("refuses an answer that comes after five minutes", async () => {
    const device = await fixture.register("ada");
    const answer = device.get(await signInOptions());
    fixture.wait(CHALLENGE_LASTS_MS);

    expect(await check(answer)).toBeNull();
  });

  it("refuses an answer to a proof", async () => {
    const device = await fixture.register("ada");
    expect(await check(device.get(await proofOptions()))).toBeNull();
  });

  it("lets nobody in when the use cannot be noted", async () => {
    const device = await fixture.register("ada");
    const answer = device.get(await signInOptions());
    const passkeys = {
      ...fixture.passkeys,
      noteUse: async () => {
        throw new Error("no answer");
      },
    };

    await expect(
      checkPasskey(
        { ...fixture.ports, passkeys },
        { answer, purpose: SIGN_IN, placeOf: () => TEST_PLACE }
      )
    ).rejects.toThrow("no answer");
  });
});

describe("a proof", () => {
  it("asks for the account's own passkeys, and takes one", async () => {
    const device = await fixture.register("ada");
    await fixture.register("grace");

    const options = await proofOptions();

    expect(options.allowCredentials).toMatchObject([
      { id: device.credentialId },
    ]);
    expect(await check(device.get(options), PROOF)).toMatchObject({
      id: "ada",
    });
  });

  it("is not asked of an account without a passkey", async () => {
    expect(await startProof(fixture.ports, ADA)).toEqual({
      status: "no-passkey",
    });
  });

  it("refuses the passkey of another account", async () => {
    await fixture.register("ada");
    const stranger = await fixture.register("grace");

    const answer = stranger.get(await proofOptions());

    expect(await check(answer, PROOF)).toBeNull();
  });

  it.each([
    ["another session of the account", { userId: "ada", sid: "ada-phone" }],
    ["another account", { userId: "grace", sid: "ada-laptop" }],
  ])("refuses the challenge of %s", async (_name, holder) => {
    const device = await fixture.register("ada");
    const answer = device.get(await proofOptions());

    expect(await check(answer, { kind: "passkey-proof", holder })).toBeNull();
  });

  it("refuses an answer to a sign-in", async () => {
    const device = await fixture.register("ada");
    const answer = device.get(await signInOptions());

    expect(await check(answer, PROOF)).toBeNull();
  });
});
