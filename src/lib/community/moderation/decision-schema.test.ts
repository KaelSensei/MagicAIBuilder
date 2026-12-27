// @vitest-environment node
/**
 * What the decision migration must keep, read from its text: nothing a player
 * published disappears with it, and a decision outlives the accounts it names
 * (I-38 requirements 3.1 and 3.5). PostgreSQL itself is exercised by
 * `prisma-decision-store.prisma.test.ts`, on demand.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const MIGRATION = readFileSync(
  "prisma/migrations/20261227060000_add_moderation_decision/migration.sql",
  "utf8"
).replaceAll(/^--.*$/gm, "");

it("leaves every item already published visible", () => {
  const states = [
    ...MIGRATION.matchAll(
      /ALTER TABLE "(\w+)" ADD COLUMN "moderationState" TEXT NOT NULL DEFAULT 'visible';/g
    ),
  ].map(([, table]) => table);

  expect(states).toEqual([
    "User",
    "Deck",
    "DeckComment",
    "DeckRating",
    "CardPackage",
  ]);
  expect(MIGRATION).not.toMatch(/\b(DROP|DELETE FROM|TRUNCATE|UPDATE ")/);
});

it("clears the accounts from a decision, and never deletes it with them", () => {
  const foreignKeys = MIGRATION.match(/FOREIGN KEY .*/g) ?? [];

  expect(foreignKeys).toHaveLength(2);
  for (const foreignKey of foreignKeys) {
    expect(foreignKey).toMatch(/REFERENCES "User"\("id"\) ON DELETE SET NULL/);
  }
});
