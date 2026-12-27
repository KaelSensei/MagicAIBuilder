/**
 * Sends a problem report from the browser and reads what became of it.
 *
 * @module bug-report/send-bug-report
 */
import type { BugReport } from "./bug-report";

/** What the form tells the player after a send. */
export type SendBugReportOutcome =
  | { readonly kind: "received" }
  | { readonly kind: "deck-unavailable" }
  | { readonly kind: "too-many"; readonly retryAfterMinutes: number }
  /** No answer, or one the form can do nothing about. */
  | { readonly kind: "failed" };

/** Without an answer after this long, the player gets the form back. */
const TIMEOUT_MS = 20_000;

const SECONDS_PER_MINUTE = 60;

/** Sends the report. It never rejects: no network is an outcome too. */
export async function sendBugReport(
  report: BugReport
): Promise<SendBugReportOutcome> {
  try {
    const response = await fetch("/api/bug-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return outcomeOf(response);
  } catch {
    return { kind: "failed" };
  }
}

function outcomeOf(response: Response): SendBugReportOutcome {
  if (response.ok) return { kind: "received" };
  switch (response.status) {
    case 422:
      return { kind: "deck-unavailable" };
    case 429:
      return {
        kind: "too-many",
        retryAfterMinutes: minutesUntil(response.headers.get("Retry-After")),
      };
    default:
      return { kind: "failed" };
  }
}

/** Whole minutes to wait, at least one, from the header's seconds. */
function minutesUntil(retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  return Math.max(1, Math.ceil(seconds / SECONDS_PER_MINUTE) || 1);
}
