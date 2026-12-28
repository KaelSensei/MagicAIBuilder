/**
 * The help panels each account dismissed, in memory: the fake of
 * `PanelDismissalStore`.
 *
 * @module help/testing/in-memory-panel-dismissal-store
 */
import type { HelpPanelId } from "@/lib/help/help-panels";
import type { PanelDismissalStore } from "@/lib/help/panel-dismissal-store";

/** The fake, and what the database does to its rows. */
export interface InMemoryPanelDismissalStore {
  readonly store: PanelDismissalStore;
  readonly deleteAccount: (userId: string) => void;
}

/** @returns a store in which nobody dismissed anything */
export function inMemoryPanelDismissalStore(): InMemoryPanelDismissalStore {
  const dismissed = new Map<string, ReadonlySet<HelpPanelId>>();
  return {
    store: {
      read: async (userId) => [...(dismissed.get(userId) ?? [])],
      async dismiss(userId, panel) {
        dismissed.set(
          userId,
          new Set([...(dismissed.get(userId) ?? []), panel])
        );
        return true;
      },
      async showAgain(userId) {
        dismissed.delete(userId);
        return true;
      },
    },
    deleteAccount: (userId) => void dismissed.delete(userId),
  };
}
