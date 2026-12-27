// @vitest-environment node
/**
 * The report store contract against the Prisma adapter, over an in-memory
 * table. `prisma-report-store.prisma.test.ts` runs it on PostgreSQL.
 */
import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { stubPrisma } from "@/test/prisma-stub";
import { prismaReportStore } from "./prisma-report-store";
import { REPORT_STORE_CONTRACT_CASES } from "./testing/report-store-contract";
import { reportTable } from "./testing/report-table-fake";

function storeOver(table: ReturnType<typeof reportTable>) {
  // Never connected: the client is only the Proxy's target.
  const prisma = new PrismaClient({
    datasourceUrl: "postgresql://none:none@127.0.0.1:1/none",
  });
  return prismaReportStore(
    stubPrisma({ prisma }, { report: table.delegate }).prisma
  );
}

describe("Prisma report store, contract over an in-memory table", () => {
  it.each([...REPORT_STORE_CONTRACT_CASES])("$name", async ({ run }) => {
    let lastId = 0;
    const nextId = (kind: string) => {
      lastId += 1;
      return `${kind}-${lastId}`;
    };
    await run({
      store: storeOver(reportTable()),
      seedPlayer: async () => nextId("player"),
      newTarget: () => ({ type: "deck", id: nextId("deck") }),
    });
  });
});

it("records the reporter's statement, and who closed the report and when", async () => {
  const table = reportTable();
  const store = storeOver(table);
  const { id } = await store.file({
    reporterId: "ben",
    target: { type: "deck", id: "deck-1" },
    reason: "spam",
    explanation: "An advert.",
  });
  expect(table.rows[0]).toMatchObject({ goodFaith: true, status: "pending" });

  await store.close({
    reportIds: [id],
    decision: "reviewed",
    moderatorId: "mod",
  });
  expect(table.rows[0]).toMatchObject({
    status: "reviewed",
    reviewedById: "mod",
    reviewedAt: expect.any(Date),
  });
});

it("shows a report whose reporter is gone, and one with a reason it does not know", async () => {
  const table = reportTable();
  table.seed({
    reporterId: null,
    targetType: "deck",
    targetId: "deck-1",
    reason: "rude",
  });

  const [found] = await storeOver(table).pendingCases();

  expect(found?.reports).toEqual([
    expect.objectContaining({ reporter: null, reason: "other" }),
  ]);
});

it("leaves out a kind of item it does not know", async () => {
  const table = reportTable();
  table.seed({
    reporterId: "ben",
    targetType: "playlist",
    targetId: "x",
    reason: "spam",
  });

  expect(await storeOver(table).pendingCases()).toEqual([]);
});
