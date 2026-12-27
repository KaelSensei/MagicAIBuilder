/**
 * The problem reports in memory, for tests of the use case and of what reads
 * them. `bug-report-store-contract.ts` holds it to the database's behaviour.
 *
 * @module bug-report/testing/in-memory-bug-report-store
 */
import type {
  BugReportStore,
  FiledBugReport,
  StoredBugReport,
} from "@/lib/bug-report/bug-report-store";

/** The store, and every report it took in the order they came. */
export interface InMemoryBugReportStore extends BugReportStore {
  readonly filed: () => readonly FiledBugReport[];
}

/** @param now - the clock that dates each report */
export function inMemoryBugReportStore(
  now: () => Date = () => new Date()
): InMemoryBugReportStore {
  const rows: { readonly filed: FiledBugReport; readonly at: Date }[] = [];
  return {
    filed: () => rows.map((row) => row.filed),
    async add(filed) {
      const { reference } = filed.report;
      if (rows.some((row) => row.filed.report.reference === reference)) {
        return false;
      }
      rows.push({ filed, at: now() });
      return true;
    },
    async newest(after, limit) {
      const newestFirst = rows
        .map(({ filed, at }) => storedOf(filed, at))
        .toSorted(
          (a, b) =>
            b.receivedAt.getTime() - a.receivedAt.getTime() ||
            (a.reference < b.reference ? 1 : -1)
        );
      const from =
        after === null
          ? 0
          : newestFirst.findIndex(({ reference }) => reference === after) + 1;
      // Like a cursor that no longer exists: nothing comes after it.
      const known = after === null || from > 0;
      const rest = known ? newestFirst.slice(from) : [];
      const reports = rest.slice(0, limit);
      return {
        reports,
        olderThan:
          rest.length > limit ? (reports.at(-1)?.reference ?? null) : null,
      };
    },
  };
}

function storedOf(
  { report, senderId }: FiledBugReport,
  receivedAt: Date
): StoredBugReport {
  const { context, ...told } = report;
  const { signedIn: _linked, ...facts } = context;
  return { ...told, ...facts, receivedAt, fromAccount: senderId !== null };
}
