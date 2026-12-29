"use client";
/**
 * The "What's this" panels this visitor dismissed, and the two ways to change
 * that (I-64 requirement 5.3): on the account when there is one that can keep
 * it, in the browser otherwise.
 *
 * Site context, browser side. One answer per tab, shared by every panel and by
 * the settings, so a panel dismissed stays away when the player comes back to
 * its page.
 *
 * @module hooks/useHelpPanels
 */
import { useContext } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SessionContext } from "next-auth/react";
import { useAccountId } from "@/hooks/useAccountId";
import {
  forgetBrowserDismissals,
  keepBrowserDismissal,
  readBrowserDismissals,
} from "@/lib/help/browser-panel-dismissals";
import {
  fetchDismissedPanels,
  sendPanelChange,
  type PanelChange,
} from "@/lib/help/help-panel-requests";
import type { HelpPanelId } from "@/lib/help/help-panels";

const EVERY_ACCOUNT = ["help-panels"] as const;

/** The panels dismissed, as far as they are known. */
type Dismissed = readonly HelpPanelId[] | undefined;

/**
 * The panels dismissed; undefined until the account or the browser has said.
 *
 * @param known - what the page's server already read of the account, null or
 *   left out when it did not
 */
export function useDismissedPanels(
  known?: readonly HelpPanelId[] | null
): Dismissed {
  const accountId = useAccountId();
  const status = useContext(SessionContext)?.status;
  const { data } = useQuery({
    queryKey: [...EVERY_ACCOUNT, accountId],
    queryFn: async () =>
      (accountId === null ? null : await fetchDismissedPanels()) ??
      readBrowserDismissals(),
    enabled: status !== undefined && status !== "loading",
    initialData: known ?? undefined,
    // One answer per tab: the two changes below keep it right.
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data;
}

/** The two changes a player can make. */
export interface HelpPanelChanges {
  /** Hides a panel for good. Never fails for the player. */
  readonly dismiss: (panel: HelpPanelId) => Promise<void>;
  /** Shows every panel again. @returns false when the account did not take it */
  readonly showAgain: () => Promise<boolean>;
}

/** How to dismiss a panel, and how to have them all back. */
export function useHelpPanelChanges(): HelpPanelChanges {
  const accountId = useAccountId();
  const status = useContext(SessionContext)?.status;
  const queryClient = useQueryClient();
  const key = [...EVERY_ACCOUNT, accountId];

  /**
   * Sends the change to the account, unless the visitor is a guest. A session
   * still loading is not a guest's: the server knows the player before the page.
   */
  const send = async (change: PanelChange) => {
    if (status === undefined || status === "unauthenticated") return "guest";
    const outcome = await sendPanelChange(change);
    // Nobody could name the account whose answer this changes: all are asked again.
    if (accountId === null) {
      void queryClient.invalidateQueries({ queryKey: EVERY_ACCOUNT });
    }
    return outcome;
  };

  return {
    async dismiss(panel) {
      queryClient.setQueryData<Dismissed>(key, (dismissed) => [
        ...(dismissed ?? []),
        panel,
      ]);
      if ((await send({ dismiss: panel })) !== "kept") {
        keepBrowserDismissal(panel);
      }
    },
    async showAgain() {
      if ((await send({ showAgain: true })) === "failed") return false;
      forgetBrowserDismissals();
      queryClient.setQueryData<Dismissed>(key, []);
      return true;
    },
  };
}
