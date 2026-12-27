// @vitest-environment node
/**
 * The two stores of problem reports against their shared contract, and what
 * the table can hold. The database adapter runs on a stand-in for Prisma's
 * `bugReport` delegate that answers the three arguments it uses.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient, type Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { stubPrisma } from "@/test/prisma-stub";
import type { BugReportStore } from "./bug-report-store";
import { prismaBugReportStore } from "./prisma-bug-report-store";
import { describeBugReportStoreContract } from "./testing/bug-report-store-contract";
import { inMemoryBugReportStore } from "./testing/in-memory-bug-report-store";

type Row = Prisma.BugReportUncheckedCreateInput & { readonly createdAt: Date };

/** The table: its primary key, and its reads newest first from a cursor. */
function prismaStoreOverATable(now: () => Date): BugReportStore {
  const rows: Row[] = [];
  const bugReport = {
    create: async ({
      data,
    }: {
      data: Prisma.BugReportUncheckedCreateInput;
    }) => {
      if (rows.some((row) => row.id === data.id)) {
        throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      }
      rows.push({ ...data, createdAt: now() });
      return { id: data.id };
    },
    findMany: async (query: {
      readonly take: number;
      readonly cursor?: { readonly id: string };
      readonly skip?: number;
    }) => {
      const newestFirst = rows.toReversed();
      const { cursor, skip = 0, take } = query;
      if (!cursor) return newestFirst.slice(0, take);
      const at = newestFirst.findIndex((row) => row.id === cursor.id);
      return at < 0 ? [] : newestFirst.slice(at + skip, at + skip + take);
    },
  };
  const { prisma } = stubPrisma(
    { prisma: new PrismaClient({ datasourceUrl: "postgresql://unused" }) },
    { bugReport }
  );
  return prismaBugReportStore(prisma);
}

describe("in memory", () => {
  describeBugReportStoreContract(inMemoryBugReportStore);
});

describe("in PostgreSQL", () => {
  describeBugReportStoreContract(prismaStoreOverATable);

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
