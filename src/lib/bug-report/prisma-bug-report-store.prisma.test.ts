// @vitest-environment node
/**
 * Runs the contract of the problem reports against the Prisma adapter on a real
 * PostgreSQL, with what only the database does: a report sent before the triage
 * migration, and the deletion of its sender's account.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * empties the table of problem reports, and deletes the rows it created.
 */
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { BugReportStore } from "./bug-report-store";
import { prismaBugReportStore } from "./prisma-bug-report-store";
import { aBugReport } from "./testing/a-bug-report";
import {
  CONTRACT_SENDERS,
  describeBugReportStoreContract,
} from "./testing/bug-report-store-contract";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

/** Rolls the test's transaction back once it has seen what it wanted. */
class RolledBack extends Error {}

describe.skipIf(!databaseUrl)("Prisma store of problem reports", () => {
  const client = new PrismaClient({ datasourceUrl: databaseUrl });

  /** The real adapter on an emptied table; the contract's clock dates each row. */
  async function emptyStore(now: () => Date): Promise<BugReportStore> {
    await client.bugReport.deleteMany();
    const store = prismaBugReportStore(client);
    return {
      ...store,
      async add(filed) {
        const added = await store.add(filed);
        if (added) {
          await client.bugReport.update({
            where: { id: filed.report.reference },
            data: { createdAt: now() },
          });
        }
        return added;
      },
    };
  }

  const deleteSenders = () =>
    client.user.deleteMany({ where: { id: { in: [...CONTRACT_SENDERS] } } });

  beforeAll(async () => {
    await deleteSenders();
    await client.user.createMany({
      data: CONTRACT_SENDERS.map((id) => ({
        id,
        email: `${id}@bug-report-store-contract.test`,
      })),
    });
    await client.deck.create({
      data: { id: "deck-1", name: "Contract deck", userId: "ada" },
    });
  });
  afterAll(async () => {
    await client.bugReport.deleteMany();
    await deleteSenders();
    await client.$disconnect();
  });

  describeBugReportStoreContract(emptyStore);

  it("reads a state it does not know as new", async () => {
    const store = await emptyStore(() => new Date());
    await store.add({ report: aBugReport(), senderId: "ada" });
    await client.bugReport.updateMany({ data: { status: "released" } });

    expect((await store.sentBy("ada", 1))[0]?.status).toBe("new");
  });

  it("stores a report while the triage columns are missing", async () => {
    const outcome = client.$transaction(async (transaction) => {
      await transaction.$executeRaw`ALTER TABLE "BugReport" DROP COLUMN "status", DROP COLUMN "answer", DROP COLUMN "githubIssueNumber", DROP COLUMN "triagedAt", DROP COLUMN "closedAt"`;
      const store = prismaBugReportStore(transaction);
      const added = await store.add({
        report: aBugReport({ reference: "MMMMM-MMMMM" }),
        senderId: null,
      });
      expect(added).toBe(true);
      throw new RolledBack();
    });

    await expect(outcome).rejects.toThrow(RolledBack);
  });

  it("loses a report, its answer included, with its sender's account", async () => {
    const store = await emptyStore(() => new Date());
    await client.user.create({
      data: { id: "leaver", email: "leaver@bug-report-store-contract.test" },
    });
    await store.add({ report: aBugReport(), senderId: "leaver" });

    await client.user.delete({ where: { id: "leaver" } });

    expect(await store.readTriage(aBugReport().reference)).toBeNull();
  });
});
