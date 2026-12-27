/**
 * An in-memory `Report` table that answers the Prisma calls of
 * `prisma-report-store.ts`, with its unique key, so that the adapter and the
 * routes run without PostgreSQL.
 *
 * Community context, reports. Hand it to `stubPrisma` as the `report` member.
 * A `where` it does not know throws, so a query cannot pass by luck. What only
 * the real database does (races, foreign keys) is left to
 * `prisma-report-store.prisma.test.ts`.
 *
 * @module community/reports/testing/report-table-fake
 */
import { isRecord } from "@/lib/guards";

/** A stored row, as the assertions read it. */
export interface ReportRow {
  readonly id: string;
  readonly reporterId: string | null;
  readonly targetType: string;
  readonly targetId: string;
  readonly reason: string;
  readonly explanation: string;
  readonly goodFaith: boolean;
  readonly status: string;
  readonly reviewedById: string | null;
  readonly reviewedAt: Date | null;
  readonly createdAt: Date;
}

/** The columns a caller of the table gives; the others have a default. */
type NewReport = Partial<ReportRow> &
  Pick<ReportRow, "reporterId" | "targetType" | "targetId" | "reason">;

function columnPasses(stored: unknown, filter: unknown): boolean {
  if (!isRecord(filter)) return stored === filter;
  if (Array.isArray(filter.in)) return filter.in.includes(stored);
  throw new Error(
    `report-table-fake: unknown filter ${JSON.stringify(filter)}`
  );
}

function rowPasses(row: ReportRow, where: Record<string, unknown>): boolean {
  const columns = new Map<string, unknown>(Object.entries(row));
  return Object.entries(where).every(([column, filter]) => {
    if (column === "OR" && Array.isArray(filter)) {
      return filter.some(
        (branch) => isRecord(branch) && rowPasses(row, branch)
      );
    }
    if (!columns.has(column)) {
      throw new Error(`report-table-fake: unknown column ${column}`);
    }
    return columnPasses(columns.get(column), filter);
  });
}

/** The first row of each item, as `distinct` on its kind and id answers. */
function onePerItem(rows: readonly ReportRow[]): readonly ReportRow[] {
  const byItem = Map.groupBy(
    rows,
    ({ targetType, targetId }) => `${targetType}:${targetId}`
  );
  return [...byItem.values()].flatMap(([first]) => first ?? []);
}

/** @returns an empty table, whose rows are a minute apart */
export function reportTable() {
  const rows: ReportRow[] = [];
  const start = Date.parse("2026-12-26T10:00:00.000Z");

  const insert = (data: NewReport): boolean => {
    const taken = rows.some(
      (row) =>
        row.reporterId !== null &&
        row.reporterId === data.reporterId &&
        row.targetType === data.targetType &&
        row.targetId === data.targetId
    );
    if (taken) return false;
    const number = rows.length + 1;
    rows.push({
      id: `cmreport${String(number).padStart(8, "0")}`,
      explanation: "",
      goodFaith: false,
      status: "pending",
      reviewedById: null,
      reviewedAt: null,
      createdAt: new Date(start + number * 60_000),
      ...data,
    });
    return true;
  };

  const passing = (where: Record<string, unknown>) =>
    rows
      .filter((row) => rowPasses(row, where))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  return {
    rows,
    /** Stores a row as the test gives it. */
    seed: insert,
    delegate: {
      createMany: async ({ data }: { data: readonly NewReport[] }) => ({
        count: data.filter(insert).length,
      }),
      updateMany: async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<ReportRow>;
      }) => {
        const changed = passing(where);
        for (const row of changed) {
          rows[rows.indexOf(row)] = { ...row, ...data };
        }
        return { count: changed.length };
      },
      findUniqueOrThrow: async ({
        where,
      }: {
        where: { reporterId_targetType_targetId: Record<string, unknown> };
      }) => {
        const [row] = passing(where.reporterId_targetType_targetId);
        if (!row) throw new Error("report-table-fake: no such report");
        return row;
      },
      findMany: async ({
        where,
        take,
        distinct,
      }: {
        where: Record<string, unknown>;
        take?: number;
        distinct?: readonly string[];
      }) =>
        (distinct ? onePerItem(passing(where)) : passing(where))
          .slice(0, take)
          .map((row) => ({
            ...row,
            reporter: row.reporterId && {
              name: null,
              username: `name-of-${row.reporterId}`,
            },
          })),
      groupBy: async ({
        where,
        take,
      }: {
        where: Record<string, unknown>;
        take: number;
      }) => {
        const groups = Map.groupBy(
          passing(where),
          ({ targetType, targetId }) => `${targetType}:${targetId}`
        );
        return [...groups.values()].slice(0, take).flatMap((group) => {
          const [oldest] = group;
          if (!oldest) return [];
          const { targetType, targetId, createdAt } = oldest;
          return {
            targetType,
            targetId,
            _count: { _all: group.length },
            _min: { createdAt },
          };
        });
      },
    },
  };
}
