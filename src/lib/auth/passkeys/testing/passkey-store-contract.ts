/**
 * What every `PasskeyStore` must do, as cases any adapter's test file runs.
 *
 * @module auth/passkeys/testing/passkey-store-contract
 */
import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import {
  MAX_PASSKEYS,
  type PasskeyRemoval,
  type PasskeyStore,
  type PasskeyToAdd,
} from "@/lib/auth/passkeys/passkey-store";
import type { OtherWaysIn } from "@/lib/auth/passkeys/ways-in";
import type { SecurityLog } from "@/lib/auth/security-log/security-log";
import type { SessionStore } from "@/lib/auth/session-registry/session-store";

/** A store under test, with a way to fill it and to look inside. */
export interface PasskeyStoreHarness {
  readonly passkeys: PasskeyStore;
  readonly sessions: SessionStore;
  readonly log: SecurityLog;
  /** @returns the id of a new account with these ways in */
  readonly seedAccount: (others: OtherWaysIn) => Promise<string>;
}

/** One promise of the port. */
export interface PasskeyStoreCase {
  readonly name: string;
  readonly run: (harness: PasskeyStoreHarness) => Promise<void>;
}

const ADDED = new Date("2026-12-27T10:00:00.000Z");
const LATER = new Date("2026-12-27T12:00:00.123Z");
const PLACE = { browser: "firefox", os: "linux", country: "FR" } as const;

/** What opens an account besides its passkeys. */
export const WAYS = {
  password: { hasPassword: true, hasGoogle: false },
  google: { hasPassword: false, hasGoogle: true },
  none: { hasPassword: false, hasGoogle: false },
} as const satisfies Readonly<Record<string, OtherWaysIn>>;

/** A passkey of the account, with a credential of its own. */
export function aPasskey(
  userId: string,
  over: Partial<PasskeyToAdd> = {}
): PasskeyToAdd {
  return {
    userId,
    credentialId: `credential-${randomUUID()}`,
    publicKey: new Uint8Array([1, 2, 255]),
    counter: 0,
    transports: ["internal", "hybrid"],
    backedUp: false,
    name: "Laptop",
    place: PLACE,
    at: ADDED,
    ...over,
  };
}

/** @returns the row's id of a passkey the store just kept */
export async function add(
  { passkeys }: Pick<PasskeyStoreHarness, "passkeys">,
  passkey: PasskeyToAdd
): Promise<string> {
  const outcome = await passkeys.add(passkey);
  if (outcome.status !== "added") throw new Error(outcome.status);
  return outcome.passkey.id;
}

/** A removal asked by the session `sid`, that ends the others. */
export function aRemoval(
  userId: string,
  id: string,
  over: Partial<PasskeyRemoval> = {}
): PasskeyRemoval {
  return {
    userId,
    id,
    sid: "here",
    endOtherSessions: true,
    place: PLACE,
    at: LATER,
    ...over,
  };
}

/** @returns the name of a new session of the account */
async function openSession(
  { sessions }: PasskeyStoreHarness,
  userId: string
): Promise<string> {
  const sid = randomUUID();
  await sessions.open({
    userId,
    sid,
    method: "passkey",
    browser: null,
    os: null,
    country: null,
    deviceId: null,
    createdAt: ADDED,
    absoluteExpiresAt: new Date("2027-01-26T10:00:00.000Z"),
    reauthenticatedAt: ADDED,
  });
  return sid;
}

const namesOf = async (
  { passkeys }: PasskeyStoreHarness,
  userId: string
): Promise<readonly string[]> =>
  ((await passkeys.waysIn(userId))?.passkeys ?? []).map(({ name }) => name);

/** The types of the account's log lines, sorted. */
export async function loggedTypes(
  { log }: Pick<PasskeyStoreHarness, "log">,
  userId: string
): Promise<readonly string[]> {
  const lines = (await log.latest(userId, new Date(0), 50)) ?? [];
  return lines.map(({ type }) => type).toSorted();
}

/** The cases every adapter runs. */
export const PASSKEY_STORE_CONTRACT_CASES: readonly PasskeyStoreCase[] = [
  {
    name: "keeps a passkey, shows it to its owner and logs it",
    run: async (harness) => {
      const { passkeys, log } = harness;
      const userId = await harness.seedAccount(WAYS.google);
      const other = await harness.seedAccount(WAYS.password);
      const passkey = aPasskey(userId, { counter: 4_294_967_295 });

      const id = await add(harness, passkey);

      expect(await passkeys.waysIn(userId)).toEqual({
        ...WAYS.google,
        passkeys: [
          {
            id,
            name: "Laptop",
            backedUp: false,
            createdAt: ADDED,
            lastUsedAt: null,
          },
        ],
      });
      expect(await passkeys.waysIn(other)).toEqual({
        ...WAYS.password,
        passkeys: [],
      });
      const { credentialId, transports, publicKey } = passkey;
      expect(await passkeys.credentialsOf(userId)).toEqual([
        { credentialId, transports },
      ]);
      expect(await passkeys.find(credentialId)).toMatchObject({
        id,
        credentialId,
        transports,
        publicKey,
        owner: { id: userId },
      });
      expect(await log.latest(userId, new Date(0), 10)).toEqual([
        { type: "passkey-added", method: null, ...PLACE, at: ADDED },
      ]);
    },
  },
  {
    name: "knows nothing of a credential nobody registered, nor of an account that is gone",
    run: async ({ passkeys }) => {
      expect(await passkeys.find("unknown")).toBeNull();
      expect(await passkeys.waysIn("gone")).toBeNull();
      expect(await passkeys.credentialsOf("gone")).toEqual([]);
      expect(await passkeys.add(aPasskey("gone"))).toEqual({
        status: "no-account",
      });
    },
  },
  {
    name: "keeps a credential once, whoever registers it again",
    run: async (harness) => {
      const ada = await harness.seedAccount(WAYS.password);
      const grace = await harness.seedAccount(WAYS.password);
      const passkey = aPasskey(ada);
      await add(harness, passkey);

      const again = await harness.passkeys.add({ ...passkey, userId: grace });

      expect(again).toEqual({ status: "already-registered" });
      expect(await namesOf(harness, grace)).toEqual([]);
      expect(await loggedTypes(harness, grace)).toEqual([]);
    },
  },
  {
    name: "stops at the most an account holds, for two added at once too",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.password);
      for (let kept = 1; kept < MAX_PASSKEYS; kept += 1) {
        await add(harness, aPasskey(userId));
      }

      const last = await Promise.all([
        harness.passkeys.add(aPasskey(userId)),
        harness.passkeys.add(aPasskey(userId)),
      ]);

      expect(last.map(({ status }) => status).toSorted()).toEqual([
        "added",
        "too-many",
      ]);
      expect(await namesOf(harness, userId)).toHaveLength(MAX_PASSKEYS);
    },
  },
  {
    name: "renames the account's own passkey, and no other's",
    run: async (harness) => {
      const ada = await harness.seedAccount(WAYS.password);
      const grace = await harness.seedAccount(WAYS.password);
      const id = await add(harness, aPasskey(ada));

      expect(await harness.passkeys.rename(grace, id, "Mine")).toBe(false);
      expect(await namesOf(harness, ada)).toEqual(["Laptop"]);
      expect(await harness.passkeys.rename(ada, id, "Phone")).toBe(true);
      expect(await namesOf(harness, ada)).toEqual(["Phone"]);
    },
  },
  {
    name: "notes each use while the signature counter grows, and refuses it otherwise",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.password);
      const id = await add(harness, aPasskey(userId, { counter: 5 }));
      const noteAt = (counter: number, backedUp = true) =>
        harness.passkeys.noteUse({ id, counter, backedUp, at: LATER });

      expect(await noteAt(5)).toBe("backwards");
      expect(await noteAt(4)).toBe("backwards");
      expect(await noteAt(0)).toBe("backwards");
      const untouched = await harness.passkeys.waysIn(userId);
      expect(untouched?.passkeys[0]).toMatchObject({
        backedUp: false,
        lastUsedAt: null,
      });

      expect(await noteAt(6)).toBe("noted");
      expect(await noteAt(6)).toBe("backwards");
      const used = await harness.passkeys.waysIn(userId);
      expect(used?.passkeys[0]).toMatchObject({
        backedUp: true,
        lastUsedAt: LATER,
      });
    },
  },
  {
    name: "takes an authenticator that never counts, and says when a passkey is gone",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.password);
      const id = await add(harness, aPasskey(userId));
      const use = { id, counter: 0, backedUp: false, at: LATER };

      expect(await harness.passkeys.noteUse(use)).toBe("noted");
      expect(await harness.passkeys.noteUse(use)).toBe("noted");
      await harness.passkeys.remove(aRemoval(userId, id));
      expect(await harness.passkeys.noteUse(use)).toBe("gone");
    },
  },
  {
    name: "removes a passkey, ends the other sessions when asked and logs it",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.password);
      const here = await openSession(harness, userId);
      const phone = await openSession(harness, userId);
      const [first, second] = [
        await add(harness, aPasskey(userId)),
        await add(harness, aPasskey(userId, { name: "Phone" })),
      ];
      const standing = async () =>
        (await harness.sessions.listLive({ userId, sid: here }, LATER))?.length;

      expect(
        await harness.passkeys.remove(
          aRemoval(userId, first, { sid: here, endOtherSessions: false })
        )
      ).toEqual({ status: "removed", ended: 0 });
      expect(await standing()).toBe(2);
      expect(await namesOf(harness, userId)).toEqual(["Phone"]);

      expect(
        await harness.passkeys.remove(aRemoval(userId, second, { sid: here }))
      ).toEqual({ status: "removed", ended: 1 });
      expect(await standing()).toBe(1);
      const ended = await harness.sessions.find({ userId, sid: phone });
      expect(ended?.record).toMatchObject({ revokedAt: LATER });
      expect(await loggedTypes(harness, userId)).toEqual([
        "passkey-added",
        "passkey-added",
        "passkey-removed",
        "passkey-removed",
        "session-ended",
      ]);
    },
  },
  {
    name: "removes no passkey of another account",
    run: async (harness) => {
      const ada = await harness.seedAccount(WAYS.password);
      const grace = await harness.seedAccount(WAYS.password);
      const id = await add(harness, aPasskey(ada));

      expect(await harness.passkeys.remove(aRemoval(grace, id))).toEqual({
        status: "not-found",
      });
      expect(await namesOf(harness, ada)).toEqual(["Laptop"]);
    },
  },
  {
    name: "removes the only passkey of an account that Google opens",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.google);
      const id = await add(harness, aPasskey(userId));

      expect(await harness.passkeys.remove(aRemoval(userId, id))).toMatchObject(
        { status: "removed" }
      );
    },
  },
  {
    // I-61 requirement 7.5.
    name: "keeps the last way in, and changes nothing else",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.none);
      const here = await openSession(harness, userId);
      await openSession(harness, userId);
      const id = await add(harness, aPasskey(userId));

      expect(
        await harness.passkeys.remove(aRemoval(userId, id, { sid: here }))
      ).toEqual({ status: "last-way-in" });

      expect(await namesOf(harness, userId)).toEqual(["Laptop"]);
      const live = await harness.sessions.listLive(
        { userId, sid: here },
        LATER
      );
      expect(live).toHaveLength(2);
      expect(await loggedTypes(harness, userId)).toEqual(["passkey-added"]);
    },
  },
  {
    name: "keeps one of two last passkeys removed at once",
    run: async (harness) => {
      const userId = await harness.seedAccount(WAYS.none);
      const ids = [
        await add(harness, aPasskey(userId)),
        await add(harness, aPasskey(userId)),
      ];

      const outcomes = await Promise.all(
        ids.map((id) => harness.passkeys.remove(aRemoval(userId, id)))
      );

      expect(outcomes.map(({ status }) => status).toSorted()).toEqual([
        "last-way-in",
        "removed",
      ]);
      expect(await namesOf(harness, userId)).toHaveLength(1);
    },
  },
];
