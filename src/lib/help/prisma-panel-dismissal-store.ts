/**
 * The PostgreSQL adapter of the "What's this" panels each account dismissed:
 * one `HelpPanelDismissal` row per account and panel.
 *
 * Site context, infrastructure. A table of its own rather than the column
 * `User.dismissedHelpPanels` the spec named: Auth.js's adapter, the sign-up and
 * the deletion read whole `User` rows, so a column missing in production would
 * stop them all, while a missing table only leaves the dismissals to the
 * browser. A row per panel also lets two tabs dismiss at once without one
 * writing over the other.
 *
 * @module help/prisma-panel-dismissal-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { helpPanelsAmong } from "./help-panels";
import type { PanelDismissalStore } from "./panel-dismissal-store";

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaPanelDismissalStore(
  client: Pick<PrismaClient, "helpPanelDismissal">
): PanelDismissalStore {
  return {
    async read(userId) {
      try {
        const rows = await client.helpPanelDismissal.findMany({
          where: { userId },
          select: { panel: true },
        });
        return helpPanelsAmong(rows.map(({ panel }) => panel));
      } catch (error) {
        if (!isMissingTable(error)) throw error;
        return null;
      }
    },
    dismiss: (userId, panel) =>
      keptUnlessNoTable(
        client.helpPanelDismissal.createMany({
          data: [{ userId, panel }],
          skipDuplicates: true,
        })
      ),
    showAgain: (userId) =>
      keptUnlessNoTable(
        client.helpPanelDismissal.deleteMany({ where: { userId } })
      ),
  };
}

/** Whether a write was kept: false while its table does not exist. */
async function keptUnlessNoTable(write: Promise<unknown>): Promise<boolean> {
  try {
    await write;
    return true;
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return false;
  }
}

/** The store the app reads and writes. */
export const panelDismissalStore = prismaPanelDismissalStore(prisma);
