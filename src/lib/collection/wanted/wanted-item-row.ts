/**
 * The columns of a `WantedItem` row, and what they say as an item.
 *
 * Collection context, infrastructure, types and pure functions: the store and the account archive
 * both read these columns.
 *
 * @module collection/wanted/wanted-item-row
 */
import type { Prisma } from "@prisma/client";
import {
  MIN_CONDITIONS,
  PRIORITIES,
  STRICTNESSES,
  WANTED_FINISHES,
  WANTED_LANGUAGES,
  WANTED_SOURCES,
  type WantedItem,
} from "./wanted-item";

/** What the player said of a card, as stored. */
export const WANTED_ITEM_ROW = {
  cardName: true,
  oracleId: true,
  scryfallId: true,
  setCode: true,
  collectorNumber: true,
  quantity: true,
  strictness: true,
  finish: true,
  language: true,
  minCondition: true,
  priority: true,
  forGifts: true,
  forTrade: true,
  source: true,
  position: true,
} as const satisfies Prisma.WantedItemSelect;

/** One such row. */
export type WantedItemRow = Prisma.WantedItemGetPayload<{
  select: typeof WANTED_ITEM_ROW;
}>;

/** The stored word, or `fallback` for one that only a later version of the site knows. */
function wordAmong<Word extends string>(
  words: readonly Word[],
  stored: string,
  fallback: Word
): Word {
  return words.find((word) => word === stored) ?? fallback;
}

/**
 * Reads a row as an item. A word this version does not know, as after a rollback, reads as the
 * default of its field, as the exact printing for the strictness and as the player's for the source:
 * the list still opens, no wish turns wider than it was, and no refresh touches it.
 */
export function wantedItemOf(
  row: WantedItemRow & { readonly id: string }
): WantedItem {
  return {
    id: row.id,
    oracleId: row.oracleId,
    cardName: row.cardName,
    scryfallId: row.scryfallId,
    setCode: row.setCode,
    collectorNumber: row.collectorNumber,
    quantity: row.quantity,
    strictness: wordAmong(STRICTNESSES, row.strictness, "exact"),
    finish: wordAmong(WANTED_FINISHES, row.finish, "any"),
    language: wordAmong(WANTED_LANGUAGES, row.language, "any"),
    minCondition: wordAmong(MIN_CONDITIONS, row.minCondition, "any"),
    priority: wordAmong(PRIORITIES, row.priority, "normal"),
    forGifts: row.forGifts,
    forTrade: row.forTrade,
    source: wordAmong(WANTED_SOURCES, row.source, "manual"),
    position: row.position,
  };
}
