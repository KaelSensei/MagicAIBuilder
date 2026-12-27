/**
 * The shared contract suite of the report store port (ADR 0005), run against
 * the in-memory fake and, on a throwaway PostgreSQL, the Prisma adapter.
 *
 * @module community/reports/testing/report-store-contract
 */
import { expect } from "vitest";
import type { ReportTarget } from "@/lib/community/reports/report-contract";
import type {
  ReportDraft,
  ReportStore,
} from "@/lib/community/reports/report-ports";

/** One store under test. */
export interface ReportStoreHarness {
  readonly store: ReportStore;
  /** @returns the id of a new player */
  readonly seedPlayer: () => Promise<string>;
  /** @returns an item nothing else in the store names */
  readonly newTarget: () => ReportTarget;
}

/** One expectation of the contract. */
export interface ReportStoreContractCase {
  readonly name: string;
  readonly run: (harness: ReportStoreHarness) => Promise<void>;
}

const CONTENT = { reason: "spam", explanation: "An advert." } as const;

/** The case of `target`, or undefined; the store may hold others. */
async function caseOf(store: ReportStore, target: ReportTarget) {
  const cases = await store.pendingCases();
  return cases.find(
    (found) =>
      found.target.type === target.type && found.target.id === target.id
  );
}

/** Every case of the `ReportStore` contract. */
export const REPORT_STORE_CONTRACT_CASES: readonly ReportStoreContractCase[] = [
  {
    name: "keeps one report per player and item, and takes a correction while it waits",
    run: async ({ store, seedPlayer, newTarget }) => {
      const target = newTarget();
      const draft: ReportDraft = {
        reporterId: await seedPlayer(),
        target,
        ...CONTENT,
      };
      const first = await store.file(draft);
      const second = await store.file({
        ...draft,
        reason: "harassment",
        explanation: "It is worse than that.",
      });

      expect(second).toEqual({ id: first.id, status: "pending" });
      expect((await caseOf(store, target))?.reports).toEqual([
        expect.objectContaining({
          id: first.id,
          reason: "harassment",
          explanation: "It is worse than that.",
        }),
      ]);
    },
  },
  {
    name: "leaves a closed report closed when its reporter sends it again",
    run: async ({ store, seedPlayer, newTarget }) => {
      const target = newTarget();
      const draft = { reporterId: await seedPlayer(), target, ...CONTENT };
      const { id } = await store.file(draft);
      await store.close({
        reportIds: [id],
        decision: "dismissed",
        moderatorId: await seedPlayer(),
      });

      expect(await store.file(draft)).toEqual({ id, status: "closed" });
      expect(await caseOf(store, target)).toBeUndefined();
    },
  },
  {
    name: "joins the reports of one item, oldest first, and keeps two kinds with one id apart",
    run: async ({ store, seedPlayer, newTarget }) => {
      const target = newTarget();
      const sameId: ReportTarget = { type: "shareLink", id: target.id };
      const [first, second] = [await seedPlayer(), await seedPlayer()];
      const oldest = await store.file({
        reporterId: first,
        target,
        ...CONTENT,
      });
      const newest = await store.file({
        reporterId: second,
        target,
        ...CONTENT,
      });
      await store.file({ reporterId: first, target: sameId, ...CONTENT });

      const found = await caseOf(store, target);
      expect(found?.reportCount).toBe(2);
      expect(found?.reports.map(({ id }) => id)).toEqual([
        oldest.id,
        newest.id,
      ]);
      expect((await caseOf(store, sameId))?.reportCount).toBe(1);
    },
  },
  {
    name: "closes only the reports it is given, and each once",
    run: async ({ store, seedPlayer, newTarget }) => {
      const target = newTarget();
      const moderatorId = await seedPlayer();
      const read = await store.file({
        reporterId: await seedPlayer(),
        target,
        ...CONTENT,
      });
      const unread = await store.file({
        reporterId: await seedPlayer(),
        target,
        ...CONTENT,
      });
      const closing = {
        reportIds: [read.id],
        decision: "reviewed",
        moderatorId,
      } as const;

      expect(await store.close(closing)).toBe(1);
      expect(await store.close(closing)).toBe(0);
      expect((await caseOf(store, target))?.reports).toEqual([
        expect.objectContaining({ id: unread.id }),
      ]);
    },
  },
  {
    name: "names the item of the given reports once, closed ones included",
    run: async ({ store, seedPlayer, newTarget }) => {
      const target = newTarget();
      const file = async () =>
        store.file({ reporterId: await seedPlayer(), target, ...CONTENT });
      const reportIds = [
        (await file()).id,
        (await file()).id,
        "no-such-report",
      ];
      await store.close({
        reportIds: reportIds.slice(0, 1),
        decision: "reviewed",
        moderatorId: await seedPlayer(),
      });

      expect(await store.targetsOf(reportIds)).toEqual([target]);
    },
  },
];
