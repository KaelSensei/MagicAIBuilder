/**
 * Saves what a moderator decided about a problem report (I-52 slice 5).
 *
 * Use case. The route has checked the moderator and the shape of the decision.
 *
 * @module bug-report/triage-bug-report
 */
import type { BugReportStore } from "./bug-report-store";
import { isClosed, isSameTriage, type BugReportTriage } from "./triage";

/** What the use case works with. */
export interface TriageBugReportPorts {
  readonly reports: Pick<BugReportStore, "readTriage" | "saveTriage">;
  readonly now: () => Date;
}

/** A decision, and what its moderator had read. */
export interface TriageBugReportCommand {
  readonly reference: string;
  readonly triage: BugReportTriage;
  /** The `triagedAt` on the moderator's page; null when nobody had looked yet. */
  readonly seenAt: Date | null;
}

/** What became of a decision. */
export type TriageBugReportResult =
  /** Stored, now or by the same request sent before. */
  | { readonly kind: "saved" }
  | { readonly kind: "not-found" }
  /** An answer to an anonymous report, which nobody could read. */
  | { readonly kind: "nobody-to-answer" }
  /** Another change came first. Nothing is stored. */
  | { readonly kind: "changed-meanwhile" };

/**
 * Saves a decision whole, unless the report changed since the moderator read
 * it. A closed report keeps the date it was first closed; reopening clears it.
 */
export async function triageBugReport(
  { reference, triage, seenAt }: TriageBugReportCommand,
  { reports, now }: TriageBugReportPorts
): Promise<TriageBugReportResult> {
  const stored = await reports.readTriage(reference);
  if (stored === null) return { kind: "not-found" };
  if (isSameTriage(stored, triage)) return { kind: "saved" };
  if (triage.answer !== null && !stored.fromAccount) {
    return { kind: "nobody-to-answer" };
  }

  const decidedAt = now();
  const saved = await reports.saveTriage({
    reference,
    triage,
    triagedAt: decidedAt,
    closedAt: isClosed(triage.status) ? (stored.closedAt ?? decidedAt) : null,
    replaces: seenAt,
  });
  return { kind: saved ? "saved" : "changed-meanwhile" };
}
