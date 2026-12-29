/**
 * Seeds the fixture the Lighthouse job audits (I-71 slice 8): a full public
 * Commander deck, ten public decks led by its commander, a large library and
 * a 20,000-row collection. Rows, ids and dates: `src/test/performance-fixture.ts`.
 *
 * Usage, on a local database with every migration applied:
 *
 *   DATABASE_URL=postgresql://… pnpm exec tsx scripts/seed-performance-fixture.ts
 *
 * Safe to repeat: it replaces its own rows and touches no other. It refuses a
 * database that is not local, because its players and decks are invented and
 * its decks are public.
 *
 * @module scripts/seed-performance-fixture
 */
import { PrismaClient } from "@prisma/client";
import { readDatabaseHost } from "../src/lib/operations/schema-command-guard";
import {
  AUDITED_FIXTURE,
  seedPerformanceFixture,
} from "../src/test/performance-fixture";

/**
 * Why the fixture may not go into this database.
 *
 * @param databaseUrl - `DATABASE_URL`; it never appears in the answer
 * @returns one line for the operator, or null when the database is local
 */
export function seedRefusal(databaseUrl: string | undefined): string | null {
  const read = readDatabaseHost(databaseUrl);
  if (!read.ok)
    return "Refusing to seed: DATABASE_URL is missing or is not a postgres URL.";
  switch (read.host.kind) {
    case "local":
      return null;
    case "production":
      return "Refusing to seed: this database is not local, and the fixture is made of invented public decks.";
    default: {
      const unhandled: never = read.host.kind;
      return unhandled;
    }
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const refusal = seedRefusal(databaseUrl);
  if (refusal !== null) {
    console.error(refusal);
    process.exitCode = 1;
    return;
  }
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    const seeded = await seedPerformanceFixture(client, AUDITED_FIXTURE);
    console.log(
      `Seeded /deck/${seeded.featuredDeckId} and /commanders/${seeded.commanderSlug}/decks`
    );
  } finally {
    await client.$disconnect();
  }
}

// Vitest imports the guard; only a direct run writes.
if (process.argv[1]?.endsWith("seed-performance-fixture.ts")) void main();
