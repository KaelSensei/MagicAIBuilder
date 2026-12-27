/**
 * The address of a view of the moderators' problem reports.
 *
 * @module components/bug-report/bug-reports-address
 */
import type { BugReportView } from "@/lib/bug-report/bug-report-store";

const INBOX = "/moderation/bug-reports";

/** @param before - the reference the page continues after; left out for the newest */
export function bugReportsAddress(
  view: BugReportView,
  before?: string
): string {
  const query = new URLSearchParams({
    ...(view === "closed" ? { state: view } : {}),
    ...(before === undefined ? {} : { before }),
  }).toString();
  return query === "" ? INBOX : `${INBOX}?${query}`;
}
