"use client";
/**
 * The stored problem reports, for a moderator to read and handle (I-52 slices 3
 * and 5): one view at a time, with the two dialogs of a report.
 *
 * The page reads the reports on the server, so a save asks it to read them
 * again; the line that confirms the save takes the focus, because the report
 * may have left the list with the button that was pressed.
 *
 * @module components/bug-report/BugReportInbox
 */
import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { useRouter } from "@/i18n/navigation";
import type {
  BugReportPage,
  BugReportView,
  StoredBugReport,
} from "@/lib/bug-report/bug-report-store";
import type { BugReportStatus } from "@/lib/bug-report/triage";
import { bugReportsAddress } from "./bug-reports-address";
import { BugReportEntry } from "./BugReportEntry";
import { IssueDialog } from "./IssueDialog";
import { TriageDialog } from "./TriageDialog";

const VIEWS = ["open", "closed"] as const satisfies readonly BugReportView[];

const DIALOGS = { triage: TriageDialog, issue: IssueDialog } as const;

interface OpenDialog {
  readonly kind: keyof typeof DIALOGS;
  readonly report: StoredBugReport;
}

interface SavedReport {
  readonly reference: string;
  readonly status: BugReportStatus;
}

interface BugReportInboxProps {
  readonly view: BugReportView;
  readonly page: BugReportPage;
}

/** One page of a view, and the way to the other view and to older reports. */
export function BugReportInbox({ view, page }: BugReportInboxProps) {
  const t = useTranslations("problemReport");
  const router = useRouter();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [saved, setSaved] = useState<SavedReport | null>(null);
  const savedRef = useRef<HTMLParagraphElement>(null);
  const focusSaved = useCallback(() => savedRef.current?.focus(), []);
  const Dialog = dialog && DIALOGS[dialog.kind];

  const open = (next: OpenDialog) => {
    // The last confirmation goes, so that closing without a save focuses the button.
    setSaved(null);
    setDialog(next);
  };

  return (
    <div className="space-y-6">
      <ViewLinks view={view} />
      {saved === null ? null : (
        <p
          ref={savedRef}
          tabIndex={-1}
          className="text-sm text-[var(--tone-success)] outline-none"
        >
          {t("inbox.saved", {
            reference: saved.reference,
            status: t(`status.${saved.status}.name`),
          })}
        </p>
      )}
      {page.reports.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("inbox.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {page.reports.map((report) => (
            <li key={report.reference} className="py-5">
              <BugReportEntry
                report={report}
                onTriage={() => open({ kind: "triage", report })}
                onPromote={() => open({ kind: "issue", report })}
              />
            </li>
          ))}
        </ul>
      )}
      {page.olderThan === null ? null : (
        <ButtonLink
          href={bugReportsAddress(view, page.olderThan)}
          variant="secondary"
        >
          {t("inbox.older")}
        </ButtonLink>
      )}
      {dialog && Dialog ? (
        <Dialog
          report={dialog.report}
          onClose={() => setDialog(null)}
          onClosed={focusSaved}
          onSaved={(status) => {
            setSaved({ reference: dialog.report.reference, status });
            setDialog(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ViewLinks({ view }: { readonly view: BugReportView }) {
  const t = useTranslations("problemReport.inbox");
  return (
    <nav aria-label={t("views")} className="flex flex-wrap gap-3">
      {VIEWS.map((option) => (
        <ButtonLink
          key={option}
          href={bugReportsAddress(option)}
          variant={option === view ? "primary" : "secondary"}
          aria-current={option === view ? "page" : undefined}
        >
          {t(option)}
        </ButtonLink>
      ))}
    </nav>
  );
}
