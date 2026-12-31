// @vitest-environment node
/**
 * Compares the Prisma schema with a real PostgreSQL that has every migration.
 * Opt-in, as the contract suites are: it runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied, and never reads `DATABASE_URL`.
 *
 * The second case drops a column and a table inside a transaction it undoes:
 * production is so between the code and its migrations.
 *
 * @module db/missing-schema.prisma.test
 */
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMissingSchema } from "./missing-schema";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

describe.skipIf(databaseUrl === "")("the schema of a real database", () => {
  let client: PrismaClient;

  beforeAll(() => {
    client = new PrismaClient({ datasourceUrl: databaseUrl });
  });
  afterAll(async () => {
    await client.$disconnect();
  });

  it("lacks nothing once every migration is applied", async () => {
    expect(await readMissingSchema(client)).toEqual([]);
  });

  it("lacks what a migration not applied would have added", async () => {
    const undo = new Error("undo");
    let missing: readonly string[] = [];

    await expect(
      client.$transaction(async (tx) => {
        await tx.$executeRaw`ALTER TABLE "Deck" DROP COLUMN "moderationState"`;
        await tx.$executeRaw`DROP TABLE "GiftReservation"`;
        missing = await readMissingSchema(tx);
        throw undo;
      })
    ).rejects.toBe(undo);

    expect([...missing].sort()).toEqual([
      "Deck.moderationState",
      "GiftReservation",
    ]);
  });
});
