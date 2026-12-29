// @vitest-environment node
/**
 * Runs the contracts of the passkey and challenge stores against the Prisma
 * adapters on a real PostgreSQL, and pins what only a database can show: a
 * write that fails takes the others back, the last way in holds under a race,
 * and the site works before the migration.
 *
 * Opt-in, as `prisma-session-store.prisma.test.ts` is: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied, and never reads `DATABASE_URL`. It deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaSessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import { prismaChallengeStore } from "./prisma-challenge-store";
import { prismaPasskeyStore } from "./prisma-passkey-store";
import { challengeFor } from "./challenge";
import { CHALLENGE_STORE_CONTRACT_CASES } from "./testing/challenge-store-contract";
import {
  add,
  aPasskey,
  aRemoval,
  loggedTypes,
  PASSKEY_STORE_CONTRACT_CASES,
  WAYS,
  type PasskeyStoreHarness,
} from "./testing/passkey-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Prisma passkey stores, contract", () => {
  let client: PrismaClient;
  let harness: PasskeyStoreHarness;
  const seeded: string[] = [];

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    harness = {
      passkeys: prismaPasskeyStore(client),
      sessions: prismaSessionStore(client),
      log: prismaSecurityLog(client),
      seedAccount: async ({ hasPassword, hasGoogle }) => {
        const google = {
          type: "oidc",
          provider: "google",
          providerAccountId: randomUUID(),
        };
        const user = await client.user.create({
          data: {
            email: `${randomUUID()}@passkey-contract.test`,
            password: hasPassword ? "a hash" : null,
            accounts: hasGoogle ? { create: google } : undefined,
          },
        });
        seeded.push(user.id);
        return user.id;
      },
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(PASSKEY_STORE_CONTRACT_CASES)("passkeys: $name", ({ run }) =>
    run(harness)
  );

  it.each(CHALLENGE_STORE_CONTRACT_CASES)("challenges: $name", ({ run }) =>
    run({
      challenges: prismaChallengeStore(client),
      seedAccount: () => harness.seedAccount(WAYS.password),
    })
  );

  it("keeps the passkey when the last write of its removal fails", async () => {
    const userId = await harness.seedAccount(WAYS.password);
    const id = await add(harness, aPasskey(userId));
    // PostgreSQL holds no NUL byte in a text: the line of the log is refused.
    const place = { browser: "\u0000", os: null, country: null };

    await expect(
      harness.passkeys.remove({ ...aRemoval(userId, id), place })
    ).rejects.toThrow();

    expect((await harness.passkeys.waysIn(userId))?.passkeys).toHaveLength(1);
    expect(await loggedTypes(harness, userId)).toEqual(["passkey-added"]);
  });

  it("goes with the account, challenges included", async () => {
    const userId = await harness.seedAccount(WAYS.password);
    const passkey = aPasskey(userId);
    await add(harness, passkey);
    const now = new Date();
    const sent = challengeFor(
      randomUUID(),
      { kind: "passkey-proof", holder: { userId, sid: "here" } },
      now
    );
    const challenges = prismaChallengeStore(client);
    await challenges.issue(sent, now);

    await client.user.delete({ where: { id: userId } });

    expect(await harness.passkeys.find(passkey.credentialId)).toBeNull();
    expect(await challenges.consume(sent.challenge)).toBeNull();
  });

  /** Runs `check` as if the migration had not created the table yet. */
  async function without(
    table: "Passkey" | "AuthChallenge",
    check: (tx: Prisma.TransactionClient) => Promise<void>
  ) {
    const undo = new Error("undo");
    const attempt = client.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`ALTER TABLE "${table}" RENAME TO "Away"`);
      await check(tx);
      throw undo;
    });
    await expect(attempt).rejects.toBe(undo);
  }

  const storeOn = (tx: Prisma.TransactionClient) =>
    prismaPasskeyStore({
      $transaction: client.$transaction,
      passkey: tx.passkey,
      user: tx.user,
    });

  // One read a case: PostgreSQL refuses every statement of a transaction after an error.
  it("shows no passkeys before the migration", async () => {
    const userId = await harness.seedAccount(WAYS.password);
    await without("Passkey", async (tx) => {
      expect(await storeOn(tx).waysIn(userId)).toBeNull();
    });
    await without("Passkey", async (tx) => {
      expect(await storeOn(tx).credentialsOf(userId)).toEqual([]);
    });
  });

  it("sends no challenge before the migration", async () => {
    const now = new Date();
    const purpose = { kind: "passkey-sign-in", holder: null } as const;
    await without("AuthChallenge", async (tx) => {
      const sent = challengeFor(randomUUID(), purpose, now);
      expect(await prismaChallengeStore(tx).issue(sent, now)).toBe(false);
    });
    await without("AuthChallenge", async (tx) => {
      expect(await prismaChallengeStore(tx).consume("any")).toBeNull();
    });
  });
});
