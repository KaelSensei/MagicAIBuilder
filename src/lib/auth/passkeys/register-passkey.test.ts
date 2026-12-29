// @vitest-environment node
/**
 * Adding a passkey: which answers are kept, and that a challenge serves once.
 * The WebAuthn library, the stores' rules and the signatures are real.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { CHALLENGE_LASTS_MS } from "./challenge";
import { MAX_PASSKEYS } from "./passkey-store";
import { startSignIn } from "./check-passkey";
import { finishRegistration, startRegistration } from "./register-passkey";
import { add, aPasskey } from "./testing/passkey-store-contract";
import { passkeyFixture, TEST_PLACE } from "./testing/passkey-fixture";
import { softAuthenticator, type Lies } from "./testing/soft-authenticator";

const ADA = { userId: "ada", sid: "ada-laptop" };

let fixture: ReturnType<typeof passkeyFixture>;
beforeEach(() => {
  fixture = passkeyFixture();
});

const finish = (answer: unknown, holder = ADA) =>
  finishRegistration(fixture.ports, holder, {
    answer,
    name: "Laptop",
    place: TEST_PLACE,
  });

describe("startRegistration", () => {
  it("asks for a passkey the sign-in page can offer, on an authenticator the account has none on", async () => {
    const known = await fixture.register("ada");

    const options = await fixture.creationFor(ADA);

    expect(options).toMatchObject({
      rp: { id: "localhost", name: "MagicAIBuilder" },
      user: { name: "ada@test.com", displayName: "Ada" },
      attestation: "none",
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
      },
      excludeCredentials: [
        { id: known.credentialId, transports: ["internal", "hybrid"] },
      ],
    });
    // Nothing of the player: only the account's id, in base64url.
    expect(Buffer.from(options.user.id, "base64url").toString()).toBe("ada");
  });

  it("sends 32 random bytes, kept for this account and session for five minutes", async () => {
    const one = await fixture.creationFor(ADA);
    const other = await fixture.creationFor(ADA);

    expect(Buffer.from(one.challenge, "base64url")).toHaveLength(32);
    expect(other.challenge).not.toBe(one.challenge);
    expect(fixture.ports.challenges.waiting()[0]).toEqual({
      challenge: one.challenge,
      kind: "passkey-register",
      ...ADA,
      expiresAt: new Date(fixture.ports.now().getTime() + 5 * 60_000),
    });
  });

  it("offers nothing where passkeys are not, and nothing past the limit", async () => {
    const ada = { email: "ada@test.com", name: null };
    expect(
      await startRegistration({ ...fixture.ports, party: null }, ADA, ada)
    ).toEqual({ status: "unavailable" });

    for (let kept = 0; kept < MAX_PASSKEYS; kept += 1) {
      await add(fixture, aPasskey("ada"));
    }
    expect(await startRegistration(fixture.ports, ADA, ada)).toEqual({
      status: "too-many",
    });
  });

  it("is not available before the migration", async () => {
    const challenges = {
      ...fixture.ports.challenges,
      issue: async () => false,
    };
    expect(
      await startRegistration({ ...fixture.ports, challenges }, ADA, {
        email: "ada@test.com",
        name: null,
      })
    ).toEqual({ status: "unavailable" });
  });
});

describe("finishRegistration", () => {
  it("keeps the public key, what the authenticator says of itself, and logs it", async () => {
    const device = softAuthenticator();
    const answer = device.create(await fixture.creationFor(ADA), {
      counter: 7,
      backedUp: true,
    });

    expect(await finish(answer)).toMatchObject({
      status: "added",
      passkey: { name: "Laptop", backedUp: true, lastUsedAt: null },
    });

    expect(fixture.passkeys.rows()).toMatchObject([
      {
        userId: "ada",
        credentialId: device.credentialId,
        counter: 7,
        // One the standard does not know is left out.
        transports: ["internal", "hybrid"],
      },
    ]);
    expect(fixture.registry.events()).toMatchObject([
      { userId: "ada", type: "passkey-added", ...TEST_PLACE },
    ]);
  });

  it("takes the passkey of an authenticator that syncs nothing", async () => {
    const answer = softAuthenticator().create(await fixture.creationFor(ADA), {
      backedUp: false,
    });

    expect(await finish(answer)).toMatchObject({
      status: "added",
      passkey: { backedUp: false },
    });
  });

  it.each<[string, Lies]>([
    ["for another site", { origin: "https://evil.test" }],
    ["for another port of this host", { origin: "http://localhost:3001" }],
    ["by an authenticator of another domain", { rpId: "evil.test" }],
    ["without unlocking the authenticator", { userVerified: false }],
    ["for a challenge never sent", { challenge: "bmV2ZXIgc2VudA" }],
  ])("refuses an answer made %s", async (_name, lies) => {
    const answer = softAuthenticator().create(
      await fixture.creationFor(ADA),
      lies
    );

    expect(await finish(answer)).toEqual({ status: "refused" });
    expect(fixture.passkeys.rows()).toEqual([]);
  });

  it.each([
    ["another account", { userId: "grace", sid: "ada-laptop" }],
    ["another session of the account", { userId: "ada", sid: "ada-phone" }],
  ])("refuses, and spends, the challenge of %s", async (_name, holder) => {
    const answer = softAuthenticator().create(await fixture.creationFor(ADA));

    expect(await finish(answer, holder)).toEqual({ status: "refused" });
    expect(await finish(answer)).toEqual({ status: "refused" });
    expect(fixture.passkeys.rows()).toEqual([]);
  });

  it("refuses an answer that comes after five minutes", async () => {
    const answer = softAuthenticator().create(await fixture.creationFor(ADA));
    fixture.wait(CHALLENGE_LASTS_MS);

    expect(await finish(answer)).toEqual({ status: "refused" });
  });

  it("lets a challenge serve once, whether the first answer was right or not", async () => {
    const options = await fixture.creationFor(ADA);
    const wrong = softAuthenticator().create(options, { userVerified: false });
    const right = softAuthenticator().create(options);

    expect(await finish(wrong)).toEqual({ status: "refused" });
    expect(await finish(right)).toEqual({ status: "refused" });
    expect(fixture.ports.challenges.waiting()).toEqual([]);
  });

  it("keeps one passkey of two answers sent at once", async () => {
    const options = await fixture.creationFor(ADA);
    const outcomes = await Promise.all([
      finish(softAuthenticator().create(options)),
      finish(softAuthenticator().create(options)),
    ]);

    expect(outcomes.map(({ status }) => status).toSorted()).toEqual([
      "added",
      "refused",
    ]);
  });

  it("refuses the challenge of a sign-in", async () => {
    const options = await fixture.creationFor(ADA);
    const signIn = await startSignIn(fixture.ports);
    const challenge = signIn.status === "ready" ? signIn.options.challenge : "";
    const answer = softAuthenticator().create(options, { challenge });

    expect(await finish(answer)).toEqual({ status: "refused" });
  });

  it.each([
    null,
    "text",
    {},
    { response: { clientDataJSON: "not JSON" } },
    { response: { clientDataJSON: "e30" } },
  ])("refuses %j", async (answer) => {
    expect(await finish(answer)).toEqual({ status: "refused" });
  });
});
