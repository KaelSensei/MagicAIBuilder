"use client";
/**
 * useOnboarding — whether this visitor or account is still offered the start
 * panel of an empty deck (I-39 functional requirements 3.1 to 3.4).
 *
 * Signed in, the answer is the account's: `onboardingDone` from InitProvider
 * (pre-fetched), written through POST/DELETE /api/user/onboarding. Signed out,
 * it is a flag in this browser's `localStorage`. A guest who dismissed the
 * panel and then signs in keeps that choice: the flag moves to the account.
 */
import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useInitContext } from "@/components/providers/InitProvider";

const LS_KEY = "mab-onboarding-done";
const ONBOARDING_ROUTE = "/api/user/onboarding";

/** Whether a guest dismissed the panel in this browser; false when storage is blocked. */
function guestDismissed(): boolean {
  try {
    return localStorage.getItem(LS_KEY) === "true";
  } catch {
    return false;
  }
}

/** Remembers a guest's dismissal. Blocked storage keeps it for this visit only. */
function rememberGuestDismissal(): void {
  try {
    localStorage.setItem(LS_KEY, "true");
  } catch {
    // The panel is already hidden; it comes back on the next page load.
  }
}

/** Forgets a guest's dismissal: it moved to the account, or the player asked for a replay. */
function forgetGuestDismissal(): void {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // Storage that cannot be read holds no dismissal either.
  }
}

/**
 * Writes the account's onboarding flag: `POST` marks it done, `DELETE` resets it.
 *
 * @returns Whether the account took the write. A failure stays silent: the
 *   screen already shows the player's choice, and the next page load reads the
 *   account again.
 */
async function writeAccountOnboarding(
  method: "POST" | "DELETE"
): Promise<boolean> {
  try {
    const response = await fetch(ONBOARDING_ROUTE, { method });
    return response.ok;
  } catch {
    return false;
  }
}

/** Moves a guest's dismissal to the account. Kept in the browser when the write fails, to try again. */
async function carryGuestDismissal(): Promise<void> {
  if (await writeAccountOnboarding("POST")) forgetGuestDismissal();
}

/**
 * The start panel's state for the current visitor or account.
 *
 * @returns Whether the panel is wanted (`startPanelWanted`, false until the
 *   session and the account have answered), whether that is still resolving,
 *   and the actions that dismiss the panel or ask for it again.
 */
export function useOnboarding() {
  const { data: session, status } = useSession();
  const { onboardingDone: initOnboardingDone, initializationStatus } =
    useInitContext();
  const sessionUserId =
    typeof session?.user?.id === "string" ? session.user.id : null;
  const [startPanelWanted, setStartPanelWanted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const resolve = (wanted: boolean) => {
      setStartPanelWanted(wanted);
      setLoading(false);
    };
    if (status === "loading") return;
    if (status === "unauthenticated") {
      resolve(!guestDismissed());
      return;
    }
    // An account that did not answer is not offered a panel it may have dismissed.
    if (initializationStatus === "error") {
      resolve(false);
      return;
    }
    if (initializationStatus !== "ready" || initOnboardingDone === null) return;
    const carried = !initOnboardingDone && guestDismissed();
    if (carried) void carryGuestDismissal();
    resolve(!initOnboardingDone && !carried);
  }, [initializationStatus, initOnboardingDone, status]);

  /** Hides the panel, for this account or this browser. */
  const completeOnboarding = useCallback(async () => {
    setStartPanelWanted(false);
    if (sessionUserId) {
      await writeAccountOnboarding("POST");
      return;
    }
    rememberGuestDismissal();
  }, [sessionUserId]);

  /** Offers the panel again ("Replay tutorial" in the user menu). */
  const resetOnboarding = useCallback(async () => {
    setStartPanelWanted(true);
    // Also signed in: a flag left here would dismiss the panel on the next load.
    forgetGuestDismissal();
    if (sessionUserId) {
      await writeAccountOnboarding("DELETE");
    }
  }, [sessionUserId]);

  return { startPanelWanted, loading, completeOnboarding, resetOnboarding };
}
