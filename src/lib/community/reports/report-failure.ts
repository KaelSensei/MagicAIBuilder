/**
 * Why a report was not sent, as far as its sender can do something about it.
 *
 * Community context (client side), pure. `ReportDialog` words it.
 *
 * @module community/reports/report-failure
 */
import { CommunityApiError } from "@/lib/community/community-client-errors";

/**
 * - `signed-out`: the session ended; signing in again fixes it.
 * - `own`: the item is the sender's.
 * - `missing`: the item is gone, or no longer public.
 * - `rate-limited`: passes by waiting a minute.
 * - `failed`: anything else; the sender may try again.
 */
export type ReportFailure =
  "signed-out" | "own" | "missing" | "rate-limited" | "failed";

/** The refusals `POST /api/reports` gives a reason for, by HTTP status. */
const FAILURE_BY_STATUS: ReadonlyMap<number, ReportFailure> = new Map([
  [401, "signed-out"],
  [403, "own"],
  [404, "missing"],
  [429, "rate-limited"],
]);

/**
 * Reads the failure of a report.
 *
 * @param error - what `sendReport` rejected with
 */
export function reportFailureOf(error: unknown): ReportFailure {
  if (!(error instanceof CommunityApiError)) return "failed";
  return FAILURE_BY_STATUS.get(error.status) ?? "failed";
}
