/**
 * In-memory fakes of the report ports, for tests that need no database.
 *
 * Community context, reports. The store fake passes `report-store-contract.ts`,
 * as the Prisma adapter does.
 *
 * @module community/reports/testing/report-fakes
 */
import type {
  ReportedItem,
  ReportTarget,
} from "@/lib/community/reports/report-contract";
import {
  targetKey,
  type DescribedItem,
  type FoundTarget,
  type ReportClosing,
  type ReportDraft,
  type ReportStore,
  type ReportTargets,
} from "@/lib/community/reports/report-ports";
import type { ReportTargetFacts } from "@/lib/community/reports/report-rules";

/** An item to seed. */
export interface FakeTarget {
  /** How a reader names it. */
  readonly named: ReportTarget;
  /** How it is stored; the same unless given, as for a share link. */
  readonly stored?: ReportTarget;
  readonly facts: ReportTargetFacts;
  readonly item?: ReportedItem;
}

/** @returns the seeded items; any other reads as missing */
export function inMemoryReportTargets(
  seed: readonly FakeTarget[]
): ReportTargets {
  const found = new Map<string, FoundTarget>();
  const items = new Map<string, DescribedItem>();
  for (const { named, stored = named, facts, item } of seed) {
    found.set(targetKey(named), { target: stored, facts });
    if (item) {
      items.set(targetKey(stored), { item, authorId: facts.authorId });
    }
  }
  return {
    find: async (named) => found.get(targetKey(named)) ?? null,
    describe: async (targets) => {
      const asked = new Set(targets.map(targetKey));
      return new Map([...items].filter(([key]) => asked.has(key)));
    },
  };
}

/** A stored report, as the fake keeps it. */
export interface FakeReport {
  readonly id: string;
  readonly draft: Omit<ReportDraft, "reporterId"> & {
    readonly reporterId: string | null;
  };
  readonly status: "pending" | ReportClosing["decision"];
  readonly reviewedById: string | null;
  readonly createdAt: Date;
}

/** The report store fake, with its rows for assertions. */
export interface InMemoryReportStore extends ReportStore {
  readonly rows: Map<string, FakeReport>;
}

/** @returns an empty report store, whose reports are a minute apart */
export function inMemoryReportStore(): InMemoryReportStore {
  const rows = new Map<string, FakeReport>();
  const start = Date.parse("2026-12-26T10:00:00.000Z");

  const earlierOf = ({ reporterId, target }: ReportDraft) =>
    [...rows.values()].find(
      ({ draft }) =>
        draft.reporterId === reporterId &&
        targetKey(draft.target) === targetKey(target)
    );

  return {
    rows,
    file: async (draft) => {
      const earlier = earlierOf(draft);
      if (earlier && earlier.status !== "pending") {
        return { id: earlier.id, status: "closed" };
      }
      const id = earlier?.id ?? `report-${rows.size + 1}`;
      const createdAt =
        earlier?.createdAt ?? new Date(start + rows.size * 60_000);
      rows.set(id, {
        id,
        draft,
        status: "pending",
        reviewedById: null,
        createdAt,
      });
      return { id, status: "pending" };
    },
    pendingCases: async () => {
      const cases = Map.groupBy(
        [...rows.values()].filter(({ status }) => status === "pending"),
        ({ draft }) => targetKey(draft.target)
      );
      return [...cases.values()].flatMap((reports) => {
        const [oldest] = reports;
        if (!oldest) return [];
        return {
          target: oldest.draft.target,
          reportCount: reports.length,
          reports: reports.map(({ id, draft, createdAt }) => ({
            id,
            reason: draft.reason,
            explanation: draft.explanation,
            createdAt,
            reporter: draft.reporterId,
          })),
        };
      });
    },
    targetsOf: async (reportIds) => {
      const targets = reportIds.flatMap(
        (id) => rows.get(id)?.draft.target ?? []
      );
      return [...new Map(targets.map((t) => [targetKey(t), t])).values()];
    },
    close: async ({ reportIds, decision, moderatorId }) => {
      let closed = 0;
      for (const id of reportIds) {
        const row = rows.get(id);
        if (row?.status !== "pending") continue;
        rows.set(id, { ...row, status: decision, reviewedById: moderatorId });
        closed += 1;
      }
      return closed;
    },
  };
}
