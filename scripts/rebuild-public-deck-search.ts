/**
 * Fills `PublicDeckSearch` from the decks, or repairs it (I-75 slice 1).
 *
 * Usage, once `20261229160000_add_public_deck_search` is applied and the code that keeps the rows
 * in step is deployed:
 *
 *   DATABASE_URL=postgresql://… pnpm db:rebuild-deck-search --dry-run
 *   DATABASE_URL=postgresql://… pnpm db:rebuild-deck-search
 *
 * Safe to repeat and to stop: it works 50 decks at a time and writes only the rows that differ. The
 * address comes from the command's own environment, never from an `.env` file, and a database that
 * is not local must also be named with `--host=<its host>`.
 *
 * @module scripts/rebuild-public-deck-search
 */
import { PrismaClient } from "@prisma/client";
import { prismaPublicDeckSearchRebuildSource } from "../src/lib/community/deck-search/prisma-public-deck-search-rebuild";
import { rebuildPublicDeckSearch } from "../src/lib/community/deck-search/rebuild-public-deck-search";
import { readDatabaseHost } from "../src/lib/operations/schema-command-guard";

const BATCH_SIZE = 50;
const DRY_RUN = "--dry-run";
const HOST = "--host=";

/** What the command line asks for, or why it is refused. */
export type RebuildPlan =
  | { readonly outcome: "run"; readonly dryRun: boolean }
  | { readonly outcome: "refuse"; readonly reason: string };

/**
 * Whether the rebuild may run, and how.
 *
 * @param databaseUrl - `DATABASE_URL`; neither it nor its host appears in the answer
 * @param argv - the arguments after the script's name; a lone `--` is pnpm's
 */
export function planRebuild(
  databaseUrl: string | undefined,
  argv: readonly string[]
): RebuildPlan {
  const options = argv.filter((option) => option !== "--");
  if (options.some((option) => option !== DRY_RUN && !option.startsWith(HOST)))
    return {
      outcome: "refuse",
      reason: `Refusing to rebuild: an option is not ${DRY_RUN} or ${HOST}<host>.`,
    };
  const read = readDatabaseHost(databaseUrl);
  if (!read.ok)
    return {
      outcome: "refuse",
      reason:
        "Refusing to rebuild: DATABASE_URL is missing or is not a postgres URL.",
    };
  const isNamed = options.includes(`${HOST}${read.host.hostname}`);
  if (read.host.kind !== "local" && !isNamed)
    return {
      outcome: "refuse",
      reason: `Refusing to rebuild: this database is not local. Name it with ${HOST}<its host> to go on.`,
    };
  return { outcome: "run", dryRun: options.includes(DRY_RUN) };
}

async function main(): Promise<void> {
  // Read before the client is built: Prisma then loads `.env` into the environment.
  const databaseUrl = process.env.DATABASE_URL;
  const plan = planRebuild(databaseUrl, process.argv.slice(2));
  if (plan.outcome === "refuse") {
    console.error(plan.reason);
    process.exitCode = 1;
    return;
  }
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    const { added, changed, removed, unchanged } =
      await rebuildPublicDeckSearch(
        prismaPublicDeckSearchRebuildSource(client),
        { dryRun: plan.dryRun, batchSize: BATCH_SIZE, now: new Date() }
      );
    console.log(
      `${plan.dryRun ? "Dry run, nothing written" : "Rebuilt"}: ${added} added, ${changed} changed, ${removed} removed, ${unchanged} unchanged`
    );
  } finally {
    await client.$disconnect();
  }
}

// Vitest imports the plan; only a direct run writes.
if (process.argv[1]?.endsWith("rebuild-public-deck-search.ts")) void main();
