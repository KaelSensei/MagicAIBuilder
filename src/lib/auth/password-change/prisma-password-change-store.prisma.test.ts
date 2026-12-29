// @vitest-environment node
/**
 * Runs the password change store contract against the Prisma adapter on a real
 * PostgreSQL, and pins what only a database can show: a write that fails takes
 * the others back.
 *
 * Opt-in, as `prisma-session-store.prisma.test.ts` is: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied, and never reads `DATABASE_URL`. It deletes the accounts it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaSessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import { prismaPasswordChangeStore } from "./prisma-password-change-store";
import {
  aChange,
  isEnded,
  loggedTypes,
  PASSWORD_CHANGE_STORE_CONTRACT_CASES,
  seedTwoSessions,
  type PasswordChangeStoreHarness,
} from "./testing/password-change-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Prisma password change store, contract", () => {
  let client: PrismaClient;
  let harness: PasswordChangeStoreHarness;
  const seeded: string[] = [];

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    harness = {
      changes: prismaPasswordChangeStore(client),
      sessions: prismaSessionStore(client),
      log: prismaSecurityLog(client),
      seedAccount: async (password) => {
        const email = `${randomUUID()}@password-change-contract.test`;
        const user = await client.user.create({ data: { email, password } });
        seeded.push(user.id);
        return user.id;
      },
      hashOf: async (id) =>
        (await client.user.findUnique({ where: { id } }))?.password ?? null,
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seeded } } });
    await client.$disconnect();
  });

  it.each(PASSWORD_CHANGE_STORE_CONTRACT_CASES)("$name", ({ run }) =>
    run(harness)
  );

  it("keeps the old password and every session when the last write fails", async () => {
    const { userId, here, phone } = await seedTwoSessions(harness);
    // PostgreSQL holds no NUL byte in a text: the line of the log is refused.
    const place = { browser: "\u0000", os: null, country: null };

    await expect(
      harness.changes.store({ ...aChange(userId, here), place })
    ).rejects.toThrow();

    expect(await harness.hashOf(userId)).toBe("old");
    expect(await isEnded(harness, userId, phone)).toBe(false);
    expect(await loggedTypes(harness, userId)).toEqual([]);
  });
});
