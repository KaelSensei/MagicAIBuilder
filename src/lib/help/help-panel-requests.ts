/**
 * What the pages ask `/api/user/help-panels` (I-64 slice 8), and the agreement
 * between them and the route.
 *
 * Site context, browser side.
 *
 * @module help/help-panel-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import { helpPanelsAmong, type HelpPanelId } from "./help-panels";

const ROUTE = "/api/user/help-panels";

/** What `GET` answers; null while the server cannot tell. */
export interface DismissedPanelsAnswer {
  readonly dismissed: readonly HelpPanelId[] | null;
}

/** What `PUT` takes: one panel dismissed, or all of them shown again. */
export type PanelChange =
  { readonly dismiss: HelpPanelId } | { readonly showAgain: true };

/** What `PUT` answers: whether the account keeps the change. */
export interface PanelChangeAnswer {
  readonly kept: boolean;
}

/**
 * The panels the signed-in account dismissed.
 *
 * @returns null when the server cannot tell, or does not answer as agreed
 */
export async function fetchDismissedPanels(): Promise<
  readonly HelpPanelId[] | null
> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch(ROUTE, { cache: "no-store", signal });
      if (!response.ok) return null;
      const body: unknown = await response.json();
      return typeof body === "object" &&
        body !== null &&
        "dismissed" in body &&
        Array.isArray(body.dismissed)
        ? helpPanelsAmong(body.dismissed)
        : null;
    });
  } catch {
    return null;
  }
}

/**
 * Sends a change to the account. Never rejects.
 *
 * @returns `kept`; `not-kept` when the account has no place for it yet;
 *   `failed` when nobody knows
 */
export async function sendPanelChange(
  change: PanelChange
): Promise<"kept" | "not-kept" | "failed"> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch(ROUTE, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
        // It must arrive even when the player leaves the page at once.
        keepalive: true,
        signal,
      });
      if (!response.ok) return "failed";
      const body: unknown = await response.json();
      const isKept =
        typeof body === "object" &&
        body !== null &&
        "kept" in body &&
        body.kept === true;
      return isKept ? "kept" : "not-kept";
    });
  } catch {
    return "failed";
  }
}
