/**
 * What Settings → Security asks the server, and what its answers mean (I-61
 * slice 4).
 *
 * Browser only.
 *
 * @module components/settings/security/security-request
 */
import { proofNeededIn } from "@/components/settings/reauth/reauth-request";
import {
  accountSecuritySchema,
  endedSessionsSchema,
  type AccountSecurity,
} from "@/lib/auth/account-security/security-contract";
import type { ChangeOutcome } from "./useSecurityChange";

/** The query that holds what the page read. */
export const ACCOUNT_SECURITY_KEY = ["account-security"] as const;

/** What the page has to show. */
export type SecurityReading =
  | { readonly kind: "read"; readonly security: AccountSecurity }
  /** This very session has ended. */
  | { readonly kind: "signed-out" };

/** @throws when the server does not answer, or not as agreed */
export async function fetchAccountSecurity(): Promise<SecurityReading> {
  const response = await fetch("/api/user/security", { cache: "no-store" });
  if (response.status === 401) return { kind: "signed-out" };
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return {
    kind: "read",
    security: accountSecuritySchema.parse(await response.json()),
  };
}

/** Why no session was ended. */
export type EndRefusal = "signed-out" | "failed";

/** What came of ending sessions: how many ended. */
export type EndOutcome = ChangeOutcome<number, EndRefusal>;

async function end(url: string, method: string): Promise<EndOutcome> {
  const response = await fetch(url, { method }).catch(() => null);
  if (response === null) return { kind: "refused", why: "failed" };
  if (response.status === 401) return { kind: "refused", why: "signed-out" };
  // It ended meanwhile, by itself or from elsewhere.
  if (response.status === 404) return { kind: "done", done: 0 };
  const proof = await proofNeededIn(response);
  if (proof !== null) return { kind: "proof-needed", proof };
  const body: unknown = await response.json().catch(() => null);
  const answer = endedSessionsSchema.safeParse(body);
  return response.ok && answer.success
    ? { kind: "done", done: answer.data.ended }
    : { kind: "refused", why: "failed" };
}

/** Ends one session by its row's id. Never rejects. */
export function endSession(id: string): Promise<EndOutcome> {
  return end(`/api/user/sessions/${encodeURIComponent(id)}`, "DELETE");
}

/** Ends every session but this one. Never rejects. */
export function endOtherSessions(): Promise<EndOutcome> {
  return end("/api/user/sessions/revoke-others", "POST");
}
