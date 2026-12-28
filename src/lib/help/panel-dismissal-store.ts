/**
 * The port of the "What's this" panels each account dismissed (I-64
 * requirement 5.3).
 *
 * Site context, application. `prisma-panel-dismissal-store.ts` is the
 * PostgreSQL adapter and `testing/in-memory-panel-dismissal-store.ts` the fake;
 * both pass the contract in `testing/panel-dismissal-store-contract.ts`.
 *
 * @module help/panel-dismissal-store
 */
import type { HelpPanelId } from "./help-panels";

/** Where the dismissals are kept. Every call rejects when the store fails. */
export interface PanelDismissalStore {
  /** @returns null when nothing can be said: the table does not exist yet */
  readonly read: (userId: string) => Promise<readonly HelpPanelId[] | null>;
  /**
   * Keeps a dismissal; a second one changes nothing.
   *
   * @returns false when it is not kept: the table does not exist yet
   */
  readonly dismiss: (userId: string, panel: HelpPanelId) => Promise<boolean>;
  /**
   * Forgets every dismissal of the account.
   *
   * @returns false when the table does not exist yet
   */
  readonly showAgain: (userId: string) => Promise<boolean>;
}
