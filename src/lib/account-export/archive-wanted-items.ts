/**
 * The account's wanted cards, for the account archive (I-56 slice 1): the columns read, and what the
 * archive says of each.
 *
 * Identity context, pure. The archive lists them in the player's own order, so it leaves out the
 * number each place is kept as, the row's id and version, and the key that tells two wishes apart.
 *
 * @module account-export/archive-wanted-items
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  WANTED_ITEM_ROW,
  wantedItemOf,
} from "@/lib/collection/wanted/wanted-item-row";
import {
  MIN_CONDITIONS,
  PRIORITIES,
  STRICTNESSES,
  WANTED_FINISHES,
  WANTED_LANGUAGES,
  WANTED_SOURCES,
} from "@/lib/collection/wanted/wanted-item";

/** A wanted item's exported columns. */
export const ARCHIVED_WANTED_ITEM = {
  id: true,
  ...WANTED_ITEM_ROW,
  createdAt: true,
} as const satisfies Prisma.WantedItemSelect;

/** One wanted item as the reader returns it. */
export type ArchivedWantedItemRow = Prisma.WantedItemGetPayload<{
  select: typeof ARCHIVED_WANTED_ITEM;
}>;

/** One card the player wants. */
export const archivedWantedItem = z.strictObject({
  cardName: z.string(),
  oracleId: z.string(),
  scryfallId: z.string(),
  setCode: z.string(),
  collectorNumber: z.string(),
  quantity: z.number().int(),
  strictness: z.enum(STRICTNESSES),
  finish: z.enum(WANTED_FINISHES),
  language: z.enum(WANTED_LANGUAGES),
  minCondition: z.enum(MIN_CONDITIONS),
  priority: z.enum(PRIORITIES),
  forGifts: z.boolean(),
  forTrade: z.boolean(),
  /** Whether the player asked for it, or the plan of their decks did (I-56 slice 2). */
  source: z.enum(WANTED_SOURCES),
  createdAt: z.iso.datetime(),
});

/** @returns the item as the archive publishes it */
export function archivedWantedItemOf(
  row: ArchivedWantedItemRow
): z.infer<typeof archivedWantedItem> {
  const { id: _id, position: _position, ...item } = wantedItemOf(row);
  return { ...item, createdAt: row.createdAt.toISOString() };
}
