/**
 * The account's deck projects, for the account archive (I-113 slice 2): the columns read, and what
 * the archive says of each.
 *
 * Identity context, pure. The archive holds what the player wrote and decided. What each slot holds
 * is computed from the decks, which the archive has too, so it is left out.
 *
 * @module account-export/archive-deck-projects
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  DECK_PROJECT_ROW,
  PROJECT_SLOT_ROW,
  slotDecisionsOf,
} from "@/lib/deck/projects/deck-project-row";

/** A project's exported columns. */
export const ARCHIVED_DECK_PROJECT = {
  ...DECK_PROJECT_ROW,
  createdAt: true,
} as const satisfies Prisma.DeckProjectSelect;

/** The exported columns of a slot the player decided something for. */
export const ARCHIVED_PROJECT_SLOT = {
  projectId: true,
  ...PROJECT_SLOT_ROW,
} as const satisfies Prisma.ProjectSlotSelect;

/** One project as the reader returns it, with its decided slots. */
export type ArchivedDeckProjectRow = Prisma.DeckProjectGetPayload<{
  select: typeof ARCHIVED_DECK_PROJECT;
}> & {
  readonly slots: readonly Prisma.ProjectSlotGetPayload<{
    select: typeof ARCHIVED_PROJECT_SLOT;
  }>[];
};

/** One project. */
export const archivedDeckProject = z.strictObject({
  name: z.string(),
  /** The set of slots it started from, such as "identities32" */
  template: z.string(),
  createdAt: z.iso.datetime(),
  /** The slots the player decided something for, and only those. */
  slots: z.array(
    z.strictObject({
      /** The slot's colour identity, "C" for colourless */
      slot: z.string(),
      /** The deck the player put there, by its id in `decks` */
      deckId: z.string().nullable(),
      plannedCommander: z
        .strictObject({ name: z.string(), oracleId: z.string() })
        .nullable(),
      note: z.string().nullable(),
      skipped: z.boolean(),
    })
  ),
});

/** @returns the project as the archive publishes it */
export function archivedDeckProjectOf(
  row: ArchivedDeckProjectRow
): z.infer<typeof archivedDeckProject> {
  return {
    name: row.name,
    template: row.template,
    createdAt: row.createdAt.toISOString(),
    slots: slotDecisionsOf(row.slots).map(
      ({ key, pinnedDeckId, plan, skipped }) => ({
        slot: key,
        deckId: pinnedDeckId ?? null,
        plannedCommander: plan
          ? { name: plan.commanderName, oracleId: plan.commanderOracleId }
          : null,
        note: plan?.note ?? null,
        skipped,
      })
    ),
  };
}
