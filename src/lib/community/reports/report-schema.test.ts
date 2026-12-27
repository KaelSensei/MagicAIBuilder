// @vitest-environment node
/**
 * What the `Report` table must keep, read from its migration: a report outlives
 * its reporter and its moderator, without their name, and the item it is about
 * (I-38 requirement 3.5). PostgreSQL itself is exercised by
 * `prisma-report-store.prisma.test.ts`, on demand.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const MIGRATION = readFileSync(
  "prisma/migrations/20261226210000_add_report/migration.sql",
  "utf8"
);

it("clears the account from a report, and never deletes the report with it", () => {
  const foreignKeys = MIGRATION.match(/FOREIGN KEY .*/g) ?? [];

  expect(foreignKeys).toHaveLength(2);
  for (const foreignKey of foreignKeys) {
    expect(foreignKey).toMatch(/REFERENCES "User"\("id"\) ON DELETE SET NULL/);
  }
});

it("copies the deck reports and leaves their table as it is", () => {
  const statements = MIGRATION.replaceAll(/^--.*$/gm, "");

  expect(statements).toMatch(
    /INSERT INTO "Report"[\s\S]+FROM "DeckReport"\s+ON CONFLICT DO NOTHING/
  );
  expect(statements).not.toMatch(/\b(DROP|DELETE FROM|TRUNCATE|UPDATE ")/);
  expect(statements).not.toMatch(/ALTER TABLE "DeckReport"/);
});
