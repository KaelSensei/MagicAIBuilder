// @vitest-environment node
/**
 * Runs the report store contract against the Prisma adapter on a real
 * PostgreSQL, where the unique key and the foreign keys do their work.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * deletes the rows it created.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { prismaReportStore } from "./prisma-report-store";
import {
  REPORT_STORE_CONTRACT_CASES,
  type ReportStoreHarness,
} from "./testing/report-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Prisma report store, contract", () => {
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  const players: string[] = [];
  const targetIds: string[] = [];

  const harness: ReportStoreHarness = {
    store: prismaReportStore(client),
    seedPlayer: async () => {
      const { id } = await client.user.create({
        data: { email: `${randomUUID()}@report-store-contract.test` },
      });
      players.push(id);
      return id;
    },
    newTarget: () => {
      const id = randomUUID();
      targetIds.push(id);
      return { type: "deck", id };
    },
  };

  afterAll(async () => {
    await client.report.deleteMany({ where: { targetId: { in: targetIds } } });
    await client.user.deleteMany({ where: { id: { in: players } } });
    await client.$disconnect();
  });

  it.each([...REPORT_STORE_CONTRACT_CASES])("$name", async ({ run }) => {
    await run(harness);
  });

  it("keeps a report, without its reporter, when they delete their account", async () => {
    const reporterId = await harness.seedPlayer();
    const target = harness.newTarget();
    const { id } = await harness.store.file({
      reporterId,
      target,
      reason: "spam",
      explanation: "An advert.",
    });

    await client.user.delete({ where: { id: reporterId } });

    const [kept] = await client.report.findMany({ where: { id } });
    expect(kept).toMatchObject({ reporterId: null, explanation: "An advert." });
  });
});
