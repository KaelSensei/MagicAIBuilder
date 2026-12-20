// @vitest-environment node
/**
 * The username filter on a real PostgreSQL: the wildcard it escapes is the database's, so only
 * the database can prove it.
 *
 * Opt-in, as `src/lib/deck/public-fork-store.prisma.test.ts` is: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration applied, and it
 * deletes exactly the accounts it created.
 *
 * ```sh
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/lib/social/username-filter.prisma.test.ts
 * ```
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { usernameFilter } from "./username-filter";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("usernameFilter on PostgreSQL", () => {
  let client: PrismaClient;
  /** Makes this run's usernames its own. */
  const run = randomUUID().slice(0, 8);
  const hyphen = `dark-elf-${run}`;

  const usernameFoundBy = async (asked: string) => {
    const account = await client.user.findFirst({
      where: { username: usernameFilter(asked) },
      select: { username: true },
    });
    return account?.username ?? null;
  };

  // A skipped suite still runs this body to list its cases, and must not build a client.
  beforeAll(async () => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
    await client.user.create({
      data: { email: `${run}@username-filter.test`, username: hyphen },
    });
  });

  afterAll(async () => {
    await client.user.deleteMany({
      where: { email: `${run}@username-filter.test` },
    });
    await client.$disconnect();
  });

  it("finds an account in any casing", async () => {
    await expect(usernameFoundBy(hyphen.toUpperCase())).resolves.toBe(hyphen);
  });

  it("does not take an underscore for the character at its place", async () => {
    await expect(usernameFoundBy(`dark_elf-${run}`)).resolves.toBeNull();
  });
});
