/**
 * Reads the account's wanted cards, for its archive (I-56 slice 1).
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-wanted-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { ARCHIVED_WANTED_ITEM } from "./archive-wanted-items";
import { noneBeforeTheTable } from "./none-before-the-table";

/** @returns the wanted cards in the player's own order, none before their table exists */
export const readWantedRows = (userId: string) =>
  noneBeforeTheTable(
    prisma.wantedItem.findMany({
      where: { userId },
      select: ARCHIVED_WANTED_ITEM,
      orderBy: { position: "asc" },
    })
  );
