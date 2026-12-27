/**
 * Sends a moderator's decision about a problem report and reads what became of it.
 *
 * @module bug-report/send-triage
 */
import type { TriageRequest } from "./triage-schema";

/** What the moderator is told after a save. */
export type SendTriageOutcome =
  /** Stored. */
  | "saved"
  /** The report is gone, deleted with its sender's account. */
  | "missing"
  /** Somebody else changed the report first. */
  | "changed"
  /** No answer, or one the page can do nothing about. */
  | "failed";

/** Without an answer after this long, the moderator gets the form back. */
const TIMEOUT_MS = 20_000;

/** Sends the decision. It never rejects: no network is an outcome too. */
export async function sendTriage(
  request: TriageRequest
): Promise<SendTriageOutcome> {
  try {
    const response = await fetch("/api/moderation/bug-reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return "saved";
    if (response.status === 404) return "missing";
    return response.status === 409 ? "changed" : "failed";
  } catch {
    return "failed";
  }
}
