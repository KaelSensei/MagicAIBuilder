/**
 * Reads what an account has read of the site, for its archive.
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-site-reading-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import {
  HELP_PANEL_DISMISSAL,
  RELEASE_NOTES_SEEN,
} from "./account-row-selects";
import { noneBeforeTheTable } from "./none-before-the-table";

/** What the account has read of the site: the release notes seen and the help panels dismissed. */
export async function readSiteReadingRows(userId: string) {
  const byUser = { where: { userId } };
  const [releaseNotesSeen, helpPanelDismissals] = await Promise.all([
    noneBeforeTheTable(
      prisma.releaseNotesSeen.findMany({
        ...byUser,
        select: RELEASE_NOTES_SEEN,
      })
    ),
    noneBeforeTheTable(
      prisma.helpPanelDismissal.findMany({
        ...byUser,
        select: HELP_PANEL_DISMISSAL,
      })
    ),
  ]);
  return { releaseNotesSeen, helpPanelDismissals };
}
