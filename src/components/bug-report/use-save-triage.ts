"use client";
/**
 * Saving a moderator's decision from one of the two dialogs of a report.
 *
 * @module components/bug-report/use-save-triage
 */
import { useState } from "react";
import type { StoredBugReport } from "@/lib/bug-report/bug-report-store";
import {
  sendTriage,
  type SendTriageOutcome,
} from "@/lib/bug-report/send-triage";
import type { BugReportStatus, BugReportTriage } from "@/lib/bug-report/triage";

/** What a dialog about one report takes. */
export interface ReportDialogProps {
  readonly report: StoredBugReport;
  readonly onClose: () => void;
  /** The decision is stored; the report now has this state. */
  readonly onSaved: (status: BugReportStatus) => void;
  /** Runs once the dialog is gone; stable across renders. */
  readonly onClosed: () => void;
}

/** Why the last save stored nothing. */
export type TriageRefusal = Exclude<SendTriageOutcome, "saved">;

interface SaveTriage {
  readonly saving: boolean;
  readonly refusal: TriageRefusal | null;
  /** Saves the fields given, over what the report says of the others. */
  readonly save: (change: Partial<BugReportTriage>) => Promise<void>;
}

/** @param dialog - the report as the moderator read it, and who to tell */
export function useSaveTriage({
  report,
  onSaved,
}: Pick<ReportDialogProps, "report" | "onSaved">): SaveTriage {
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<TriageRefusal | null>(null);

  const save = async (change: Partial<BugReportTriage>) => {
    if (saving) return;
    setSaving(true);
    setRefusal(null);
    const { reference, status, answer, issueNumber, triagedAt } = report;
    const triage = { status, answer, issueNumber, ...change };
    const outcome = await sendTriage({
      reference,
      ...triage,
      seenAt: triagedAt?.toISOString() ?? null,
    });
    setSaving(false);
    if (outcome === "saved") onSaved(triage.status);
    else setRefusal(outcome);
  };

  return { saving, refusal, save };
}
