/**
 * The problem reports in memory, for tests of the use case and of what reads
 * them. `bug-report-store-contract.ts` holds it to the database's behaviour.
 *
 * @module bug-report/testing/in-memory-bug-report-store
 */
import { storedPageOf } from "@/lib/bug-report/bug-report";
import type {
  BugReportStore,
  FiledBugReport,
  StoredBugReport,
  TriageState,
} from "@/lib/bug-report/bug-report-store";
import { UNTRIAGED } from "@/lib/bug-report/triage";

/** A report as the memory holds it. */
interface Row {
  readonly filed: FiledBugReport;
  readonly at: Date;
  readonly triage: Omit<TriageState, "fromAccount">;
}

/** The store, and every report it took in the order they came. */
export interface InMemoryBugReportStore extends BugReportStore {
  readonly filed: () => readonly FiledBugReport[];
}

/** @param now - the clock that dates each report */
export function inMemoryBugReportStore(
  now: () => Date = () => new Date()
): InMemoryBugReportStore {
  const rows: Row[] = [];
  const at = (reference: string) =>
    rows.findIndex(({ filed }) => filed.report.reference === reference);
  const newestFirst = () =>
    rows.toSorted(
      (a, b) =>
        b.at.getTime() - a.at.getTime() ||
        (a.filed.report.reference < b.filed.report.reference ? 1 : -1)
    );
  return {
    filed: () => rows.map((row) => row.filed),
    async add(filed) {
      const { reference } = filed.report;
      if (at(reference) >= 0) return false;
      rows.push({
        filed,
        at: now(),
        triage: { ...UNTRIAGED, closedAt: null },
      });
      return true;
    },
    async newest({ view, after, limit }) {
      if (after !== null && at(after) < 0) {
        return { reports: [], olderThan: null };
      }
      const sorted = newestFirst();
      const from =
        sorted.findIndex(({ filed }) => filed.report.reference === after) + 1;
      const rest = sorted
        .slice(from)
        .filter(
          ({ triage }) => (triage.closedAt === null) === (view === "open")
        );
      const reports = rest.slice(0, limit).map(storedOf);
      return {
        reports,
        olderThan:
          rest.length > limit ? (reports.at(-1)?.reference ?? null) : null,
      };
    },
    async sentBy(senderId, limit) {
      return newestFirst()
        .filter(({ filed }) => filed.senderId === senderId)
        .slice(0, limit)
        .map(storedOf)
        .map(
          ({
            reference,
            receivedAt,
            kind,
            description,
            expected,
            status,
            answer,
            issueNumber,
            triagedAt,
          }) => ({
            reference,
            receivedAt,
            kind,
            description,
            expected,
            status,
            answer,
            issueNumber,
            triagedAt,
          })
        );
    },
    async readTriage(reference) {
      const row = rows[at(reference)];
      return row
        ? { ...row.triage, fromAccount: row.filed.senderId !== null }
        : null;
    },
    async saveTriage({ reference, triage, triagedAt, closedAt, replaces }) {
      const index = at(reference);
      const row = rows[index];
      if (row?.triage.triagedAt?.getTime() !== replaces?.getTime() || !row) {
        return false;
      }
      rows[index] = { ...row, triage: { ...triage, triagedAt, closedAt } };
      return true;
    },
  };
}

function storedOf({ filed, at, triage }: Row): StoredBugReport {
  const { context, helpArticle: _article, ...told } = filed.report;
  const { signedIn: _linked, ...facts } = context;
  const { closedAt: _closedAt, ...shown } = triage;
  return {
    ...told,
    ...facts,
    page: storedPageOf(filed.report),
    ...shown,
    receivedAt: at,
    fromAccount: filed.senderId !== null,
  };
}
