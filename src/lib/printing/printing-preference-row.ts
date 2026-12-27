/**
 * The columns read of a player's `PrintingPreference` row: by the rule's store
 * and by the account download.
 *
 * @module printing/printing-preference-row
 */
import type { Prisma } from "@prisma/client";

export const PRINTING_PREFERENCE_ROW = {
  order: true,
  frame: true,
  excludeUniversesBeyond: true,
  excludeSecretLair: true,
  excludeTheList: true,
  excludePromo: true,
  ownedFirst: true,
  updatedAt: true,
} as const satisfies Prisma.PrintingPreferenceSelect;

/** One such row. */
export type PrintingPreferenceRow = Prisma.PrintingPreferenceGetPayload<{
  select: typeof PRINTING_PREFERENCE_ROW;
}>;
