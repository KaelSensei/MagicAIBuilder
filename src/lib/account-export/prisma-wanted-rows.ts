/**
 * Reads the account's wanted cards, for its archive (I-56 slices 1 and 2).
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-wanted-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isMissingColumn } from "@/lib/db/prisma-errors";
import {
  ARCHIVED_WANTED_ITEM,
  type ArchivedWantedItemRow,
} from "./archive-wanted-items";
import { noneBeforeTheTable } from "./none-before-the-table";

/** @returns the wanted cards in the player's own order, none before their table exists */
export const readWantedRows = (userId: string) =>
  noneBeforeTheTable(wantedRowsOf(userId));

/**
 * The archive must not leave out cards the player has: until the migration that adds `source`, they
 * are read without it, and the player asked for each of them.
 */
async function wantedRowsOf(userId: string): Promise<ArchivedWantedItemRow[]> {
  const query = { where: { userId }, orderBy: { position: "asc" } } as const;
  try {
    return await prisma.wantedItem.findMany({
      ...query,
      select: ARCHIVED_WANTED_ITEM,
    });
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    const { source: _source, ...columns } = ARCHIVED_WANTED_ITEM;
    const rows = await prisma.wantedItem.findMany({
      ...query,
      select: columns,
    });
    return rows.map((row) => ({ ...row, source: "manual" }));
  }
}
