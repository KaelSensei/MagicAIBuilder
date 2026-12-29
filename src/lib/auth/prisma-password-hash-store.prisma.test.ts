// @vitest-environment node
/**
 * Runs the password hash store contract against the Prisma adapter on a real
 * PostgreSQL.
 *
 * Opt-in. It runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * deletes the users it created.
 *
 * ```
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/auth/prisma-password-hash-store.prisma.test.ts
 * ```
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prismaPasswordHashStore } from "./prisma-password-hash-store";
import {
  PASSWORD_HASH_STORE_CONTRACT_CASES,
  type PasswordHashStoreHarness,
} from "./testing/password-hash-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Prisma password hash store, contract", () => {
  let client: PrismaClient;
  let harness: PasswordHashStoreHarness;
  const seededUsers: string[] = [];

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl, log: [] });
    harness = {
      store: prismaPasswordHashStore(client),
      seedAccount: async (password) => {
        const email = `${randomUUID()}@password-hash-contract.test`;
        const user = await client.user.create({ data: { email, password } });
        seededUsers.push(user.id);
        return user.id;
      },
      hashOf: async (id) =>
        (await client.user.findUnique({ where: { id } }))?.password ?? null,
    };
  });
  afterAll(async () => {
    await client.user.deleteMany({ where: { id: { in: seededUsers } } });
    await client.$disconnect();
  });

  it.each(PASSWORD_HASH_STORE_CONTRACT_CASES)("$name", ({ run }) =>
    run(harness)
  );

  it("does not mark the account as edited", async () => {
    const userId = await harness.seedAccount("old");
    const before = await client.user.findUnique({ where: { id: userId } });

    await harness.store.replaceHash({
      userId,
      currentHash: "old",
      newHash: "new",
    });

    const after = await client.user.findUnique({ where: { id: userId } });
    expect(after?.updatedAt).toEqual(before?.updatedAt);
  });
});
