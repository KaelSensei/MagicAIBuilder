/**
 * The passkey use cases on in-memory stores, with a clock the test moves.
 * Tests only.
 *
 * @module auth/passkeys/testing/passkey-fixture
 */
import {
  finishRegistration,
  startRegistration,
} from "@/lib/auth/passkeys/register-passkey";
import type { CreationOptions } from "@/lib/auth/passkeys/webauthn";
import {
  aSessionAccount,
  inMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import { inMemoryChallengeStore } from "./in-memory-challenge-store";
import { inMemoryPasskeyStore } from "./in-memory-passkey-store";
import { WAYS } from "./passkey-store-contract";
import {
  softAuthenticator,
  type SoftAuthenticator,
} from "./soft-authenticator";

/** Where the tests' browsers are. */
export const TEST_PLACE = {
  browser: "firefox",
  os: "linux",
  country: "FR",
} as const;

/** The site the tests' passkeys are made for. */
export const TEST_PARTY = {
  id: "localhost",
  origin: "http://localhost:3000",
} as const;

/** Builds the stores, with the accounts "ada" and "grace", who have a password. */
export function passkeyFixture(start = new Date()) {
  const registry = inMemorySessionStore();
  const passkeys = inMemoryPasskeyStore(registry);
  const clock = { now: start };
  for (const id of ["ada", "grace"]) {
    registry.addAccount(aSessionAccount(id));
    passkeys.setAccount(id, WAYS.password);
  }
  const ports = {
    party: TEST_PARTY,
    challenges: inMemoryChallengeStore(),
    passkeys,
    log: registry.eventLog,
    now: () => clock.now,
  };

  /** @returns what the browser is asked to make a passkey with */
  const creationFor = async (holder: SessionKey): Promise<CreationOptions> => {
    const { email, name } = aSessionAccount(holder.userId);
    const started = await startRegistration(ports, holder, { email, name });
    if (started.status !== "ready") throw new Error(started.status);
    return started.options;
  };

  return {
    ports,
    registry,
    passkeys,
    creationFor,
    /** Lets time pass. */
    wait: (ms: number) => {
      clock.now = new Date(clock.now.getTime() + ms);
    },
    /** @returns an authenticator that holds a passkey of the account */
    register: async (
      userId: string,
      counter = 0
    ): Promise<SoftAuthenticator> => {
      const holder = { userId, sid: `sid-${userId}` };
      const device = softAuthenticator();
      const answer = device.create(await creationFor(holder), { counter });
      const outcome = await finishRegistration(ports, holder, {
        answer,
        name: "Laptop",
        place: TEST_PLACE,
      });
      if (outcome.status !== "added") throw new Error(outcome.status);
      return device;
    },
  };
}
