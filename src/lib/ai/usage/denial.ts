/**
 * An AI call refused before a model ran: its reasons, and the status and body
 * the routes send them with.
 *
 * AI usage. The browser reads that body back with `denial-response`, which
 * holds the schema.
 *
 * @module ai/usage/denial
 */
import type { AiRoute } from "./policy";

/**
 * Why an AI call was refused before it reached a model, shared by the routes
 * that send it and the hooks that read it.
 *
 * - `allowance_exhausted`: this user has made every call this route allows
 *   this month (HTTP 429).
 * - `ai_spend_ceiling_reached`: the month's spend across all users reached the
 *   global ceiling, so AI is off for everyone until the reset (HTTP 503).
 */
export type AiCallDenial =
  | {
      readonly code: "allowance_exhausted";
      readonly route: AiRoute;
      readonly limit: number;
      readonly resetsAt: Date;
    }
  | { readonly code: "ai_spend_ceiling_reached"; readonly resetsAt: Date };

/**
 * The HTTP status a denial is sent with.
 *
 * @param denial - why the call was refused
 * @returns 429 for the user's own allowance, 503 for the global ceiling
 */
export function aiCallDenialStatus(denial: AiCallDenial): 429 | 503 {
  switch (denial.code) {
    case "allowance_exhausted":
      return 429;
    case "ai_spend_ceiling_reached":
      return 503;
    default: {
      const unreachable: never = denial;
      return unreachable;
    }
  }
}

/**
 * The JSON body a denial is sent as. `error` is a fixed English line for API
 * callers; the app shows its own localized text from `code`.
 *
 * @param denial - why the call was refused
 * @returns the response body, with `resetsAt` as an ISO-8601 instant
 */
export function aiCallDenialBody(
  denial: AiCallDenial
): Record<string, unknown> {
  switch (denial.code) {
    case "allowance_exhausted":
      return {
        error: "Monthly AI allowance used up",
        code: denial.code,
        route: denial.route,
        limit: denial.limit,
        resetsAt: denial.resetsAt.toISOString(),
      };
    case "ai_spend_ceiling_reached":
      return {
        error: "AI is paused until the monthly budget resets",
        code: denial.code,
        resetsAt: denial.resetsAt.toISOString(),
      };
    default: {
      const unreachable: never = denial;
      return unreachable;
    }
  }
}
