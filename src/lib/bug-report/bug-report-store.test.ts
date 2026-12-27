// @vitest-environment node
/**
 * The in-memory store of problem reports against the shared contract, and what
 * the table can hold. The database adapter meets the contract on a real
 * PostgreSQL, in `prisma-bug-report-store.prisma.test.ts`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { stubPrisma } from "@/test/prisma-stub";
import { prismaBugReportStore } from "./prisma-bug-report-store";
import { describeBugReportStoreContract } from "./testing/bug-report-store-contract";
import { inMemoryBugReportStore } from "./testing/in-memory-bug-report-store";

describe("in memory", () => {
  describeBugReportStoreContract(inMemoryBugReportStore);
});

describe("in PostgreSQL", () => {
  it("passes on any failure but a taken reference", async () => {
    const { prisma } = stubPrisma(
      { prisma: new PrismaClient({ datasourceUrl: "postgresql://unused" }) },
      {
        bugReport: {
          create: () => Promise.reject(new Error("no such table")),
        },
      }
    );
    const { aBugReport } = await import("./testing/a-bug-report");

    await expect(
      prismaBugReportStore(prisma).add({ report: aBugReport(), senderId: null })
    ).rejects.toThrow("no such table");
  });
});

/**
 * The table is the last guard of requirement 3.4: a column that could hold an
 * address or a browser's signature is a decision, not an addition.
 */
describe("the BugReport table", () => {
  it("has these columns and no other", () => {
    const schema = readFileSync(
      join(process.cwd(), "prisma", "schema.prisma"),
      "utf8"
    );
    const body = /^model BugReport \{([^}]*)\}/m.exec(schema)?.[1] ?? "";
    const fields = [...body.matchAll(/^ {2}(\w+) /gm)].map(([, name]) => name);

    expect(fields).toEqual([
      "id",
      "userId",
      "user",
      "kind",
      "description",
      "expected",
      "deckId",
      "deck",
      "page",
      "locale",
      "build",
      "browser",
      "browserMajor",
      "os",
      "viewport",
      "errorDigest",
      "errorEventId",
      "createdAt",
      "status",
      "answer",
      "githubIssueNumber",
      "triagedAt",
      "closedAt",
    ]);
  });

  it("loses an account's reports with the account, and a deck without its report", () => {
    const migration = readFileSync(
      join(
        process.cwd(),
        "prisma/migrations/20261226200000_add_bug_report/migration.sql"
      ),
      "utf8"
    );

    expect(migration).toMatch(
      /FOREIGN KEY \("userId"\) REFERENCES "User"\("id"\) ON DELETE CASCADE/
    );
    expect(migration).toMatch(
      /FOREIGN KEY \("deckId"\) REFERENCES "Deck"\("id"\) ON DELETE SET NULL/
    );
  });
});
