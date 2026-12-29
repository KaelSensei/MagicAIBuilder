/**
 * The columns the account download reads of a player's `PrintingPin` rows.
 *
 * @module printing/printing-pin-row
 */
import type { Prisma } from "@prisma/client";

export const PRINTING_PIN_ROW = {
  cardName: true,
  oracleId: true,
  scryfallId: true,
  setCode: true,
  collectorNumber: true,
  createdAt: true,
} as const satisfies Prisma.PrintingPinSelect;

/** One such row. */
export type PrintingPinRow = Prisma.PrintingPinGetPayload<{
  select: typeof PRINTING_PIN_ROW;
}>;
