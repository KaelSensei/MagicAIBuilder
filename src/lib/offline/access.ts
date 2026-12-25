/**
 * Who may read the saved copy (I-19 requirements 3.1 to 3.3). Pure.
 *
 * With an answer from the site, only the account that saved the copy reads
 * it. Without one, as in a room with no signal, the session cannot be checked:
 * its cookie is hidden from scripts. The copy then opens until the date the
 * site last gave for the end of that account's sign-in, and no later. The
 * decision and its limits: docs/adr/0012-offline-copy-lease.md.
 *
 * @module offline/access
 */
import type { OfflineLease } from "./lease";

/** What the site says about the session, or that it says nothing. */
export type SessionAnswer =
  | {
      readonly kind: "signedIn";
      readonly accountId: string;
      /** When this sign-in ends unless it is used again. */
      readonly expiresAt: number;
    }
  | { readonly kind: "signedOut" }
  | { readonly kind: "unknown" };

/** Why a copy must be deleted instead of read. */
export type WithdrawalReason = "signedOut" | "otherAccount" | "expired";

/** What to do with the copy. */
export type OfflineAccess =
  | { readonly kind: "none" }
  | {
      readonly kind: "open";
      /** The lease, renewed when the site confirmed the account. */
      readonly lease: OfflineLease;
    }
  | { readonly kind: "withdrawn"; readonly reason: WithdrawalReason }
  | { readonly kind: "clockBehind" };

/**
 * How far the clock may be behind the last check. A phone that corrects its
 * clock by minutes keeps its deck; one set back by days does not reopen a
 * copy whose sign-in has ended.
 */
const CLOCK_TOLERANCE_MS = 60 * 60 * 1000;

/** The answer when the site was not reached. */
function accessWithoutAnswer(lease: OfflineLease, now: number): OfflineAccess {
  if (now >= lease.expiresAt) return { kind: "withdrawn", reason: "expired" };
  if (now < lease.confirmedAt - CLOCK_TOLERANCE_MS) {
    return { kind: "clockBehind" };
  }
  return { kind: "open", lease };
}

/**
 * Decides whether the saved copy may be read now.
 *
 * @param lease - the lease of the copy, or null when none is saved
 * @param answer - what the site says about the session
 * @param now - the device's clock, in milliseconds since 1970
 */
export function offlineAccess(
  lease: OfflineLease | null,
  answer: SessionAnswer,
  now: number
): OfflineAccess {
  if (lease === null) return { kind: "none" };
  switch (answer.kind) {
    case "signedOut":
      return { kind: "withdrawn", reason: "signedOut" };
    case "signedIn":
      return answer.accountId === lease.accountId
        ? {
            kind: "open",
            lease: { ...lease, confirmedAt: now, expiresAt: answer.expiresAt },
          }
        : { kind: "withdrawn", reason: "otherAccount" };
    case "unknown":
      return accessWithoutAnswer(lease, now);
    default: {
      const unreachable: never = answer;
      return unreachable;
    }
  }
}
