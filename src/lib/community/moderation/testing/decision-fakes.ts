/**
 * An in-memory fake of the decision store, for tests that need no database.
 *
 * Community context, moderation. It passes `decision-store-contract.ts`, as the
 * Prisma adapter does.
 *
 * @module community/moderation/testing/decision-fakes
 */
import { targetKey } from "@/lib/community/reports/report-ports";
import type { ModeratedTarget } from "@/lib/community/moderation/decision-contract";
import type {
  DecisionStore,
  StoredDecision,
} from "@/lib/community/moderation/decision-ports";

/** A waiting report the fake can close. */
export interface FakeWaitingReport {
  readonly id: string;
  readonly target: ModeratedTarget;
  readonly reporterId: string | null;
}

/** A stored decision, with the two accounts no reader is told of. */
export interface FakeDecision extends StoredDecision {
  readonly authorId: string | null;
  readonly moderatorId: string;
}

/** The fake, with its rows for seeding and assertions. */
export interface InMemoryDecisionStore extends DecisionStore {
  readonly rows: FakeDecision[];
  readonly waiting: Map<string, FakeWaitingReport>;
}

/** @returns an empty store, whose decisions are a minute apart */
export function inMemoryDecisionStore(): InMemoryDecisionStore {
  const rows: FakeDecision[] = [];
  const waiting = new Map<string, FakeWaitingReport>();
  const hidden = new Map<string, ModeratedTarget>();
  const start = Date.parse("2026-12-27T10:00:00.000Z");
  const latestFirst = () => [...rows].reverse();

  return {
    rows,
    waiting,
    apply: async (draft) => {
      const key = targetKey(draft.target);
      const read = (draft.action === "hide" ? draft.reportIds : []).flatMap(
        (id) => {
          const report = waiting.get(id);
          return report && targetKey(report.target) === key ? [report] : [];
        }
      );
      for (const { id } of read) waiting.delete(id);
      if (hidden.has(key) === (draft.action === "hide")) return false;
      if (draft.action === "hide") hidden.set(key, draft.target);
      else hidden.delete(key);
      rows.push({
        id: `decision-${rows.length + 1}`,
        target: draft.target,
        action: draft.action,
        origin: read.some(({ reporterId }) => reporterId !== draft.moderatorId)
          ? "report"
          : "ownReview",
        ground: draft.action === "hide" ? draft.ground : null,
        facts: draft.facts,
        decidedAt: new Date(start + rows.length * 60_000),
        authorId: draft.authorId,
        moderatorId: draft.moderatorId,
      });
      return true;
    },
    hiddenTargets: async () =>
      latestFirst().flatMap((row) => {
        const key = targetKey(row.target);
        const latest = latestFirst().find(
          ({ target }) => targetKey(target) === key
        );
        return hidden.has(key) && latest === row
          ? [{ target: row.target, hiddenBy: row }]
          : [];
      }),
    decisionsAbout: async (authorId) =>
      latestFirst().filter((row) => row.authorId === authorId),
  };
}
