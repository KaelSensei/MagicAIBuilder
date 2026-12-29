/**
 * A stored project and its slots, read from their rows (I-113 slice 2).
 *
 * Deck building context, pure. The account archive reads the same columns
 * (`lib/account-export/archive-deck-projects.ts`).
 *
 * @module deck/projects/deck-project-row
 */
import type { Prisma } from "@prisma/client";
import { PROJECT_TEMPLATES } from "@/lib/deck/project-templates";
import type { CommanderPlan, DeckProject, SlotDecision } from "./deck-project";

/** The columns of a project. */
export const DECK_PROJECT_ROW = {
  id: true,
  name: true,
  template: true,
} as const satisfies Prisma.DeckProjectSelect;

/** The columns of a slot the player decided something for. */
export const PROJECT_SLOT_ROW = {
  key: true,
  pinnedDeckId: true,
  plannedOracleId: true,
  plannedCardName: true,
  planNote: true,
  skipped: true,
} as const satisfies Prisma.ProjectSlotSelect;

type ProjectRow = Prisma.DeckProjectGetPayload<{
  select: typeof DECK_PROJECT_ROW;
}>;
type SlotRow = Prisma.ProjectSlotGetPayload<{
  select: typeof PROJECT_SLOT_ROW;
}>;

function planOf(row: SlotRow): CommanderPlan | null {
  const { plannedOracleId, plannedCardName, planNote } = row;
  if (plannedOracleId === null || plannedCardName === null) return null;
  return {
    commanderOracleId: plannedOracleId,
    commanderName: plannedCardName,
    ...(planNote !== null && { note: planNote }),
  };
}

/** @returns what the player decided; nothing for a row whose only deck was deleted */
export function slotDecisionsOf(
  rows: readonly SlotRow[]
): readonly SlotDecision[] {
  return rows.flatMap((row) => {
    const { key, pinnedDeckId, skipped } = row;
    const plan = planOf(row);
    if (pinnedDeckId === null && plan === null && !skipped) return [];
    return {
      key,
      skipped,
      ...(pinnedDeckId !== null && { pinnedDeckId }),
      ...(plan !== null && { plan }),
    };
  });
}

/** @returns the project, or none for a template this version of the site does not know */
export function deckProjectsOf(
  row: ProjectRow,
  slots: readonly SlotRow[]
): readonly DeckProject[] {
  const template = PROJECT_TEMPLATES.find((known) => known === row.template);
  if (template === undefined) return [];
  const { id, name } = row;
  return [{ id, name, template, decisions: slotDecisionsOf(slots) }];
}
