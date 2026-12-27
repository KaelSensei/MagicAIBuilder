/**
 * Records the SQL statements the app sends to PostgreSQL while it answers one
 * request, for the query budgets (`src/test/query-budgets.prisma.test.ts`,
 * I-71 spec 2.3).
 *
 * It counts statements, not Prisma calls: one `findMany` with two relations is
 * three statements, and an N+1 hidden in a relation shows as well as one in a
 * loop.
 *
 * @module test/query-counter
 */
import { Prisma, PrismaClient } from "@prisma/client";

/** What one request sent, and what it answered. */
export interface RecordedRequest<Answer> {
  readonly answer: Answer;
  /** Every statement, in the order PostgreSQL received them. */
  readonly statements: readonly string[];
}

/** A client whose statements can be read request by request. */
export interface QueryCounter {
  readonly client: PrismaClient;
  /**
   * Runs `request` and returns the statements it sent. One at a time: two
   * overlapping calls would each count the other's statements.
   */
  readonly record: <Answer>(
    request: () => Promise<Answer>
  ) => Promise<RecordedRequest<Answer>>;
}

/** Opens each marker statement; no statement of the app contains it. */
const MARKER = "query-counter-marker";

/**
 * Builds a counter on its own Prisma client.
 *
 * Prisma reports a statement after the call that sent it may have returned.
 * So `record` sends a marker statement last and waits for its report: reports
 * come in order, and every statement of the request is then in.
 *
 * @param databaseUrl - a throwaway database, never the app's
 */
export function queryCounter(databaseUrl: string): QueryCounter {
  const client = new PrismaClient({
    datasourceUrl: databaseUrl,
    log: [{ emit: "event", level: "query" }],
  });
  const reported: string[] = [];
  let onReport: (() => void) | null = null;
  let markers = 0;

  client.$on("query", ({ query }) => {
    reported.push(query);
    onReport?.();
  });

  /** Waits until PostgreSQL's log has caught up. @returns the marker's index. */
  async function catchUp(): Promise<number> {
    markers += 1;
    const marker = `${MARKER}-${markers}`;
    const isIn = () => reported.findIndex((query) => query.includes(marker));
    const arrived = new Promise<void>((resolve) => {
      onReport = () => {
        if (isIn() >= 0) resolve();
      };
    });
    await client.$queryRaw(Prisma.raw(`SELECT 1 /* ${marker} */`));
    await arrived;
    onReport = null;
    return isIn();
  }

  return {
    client,
    async record(request) {
      const start = (await catchUp()) + 1;
      const answer = await request();
      const end = await catchUp();
      return { answer, statements: reported.slice(start, end) };
    },
  };
}
