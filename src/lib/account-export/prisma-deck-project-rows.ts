/**
 * Reads the account's deck projects, for its archive (I-113 slice 2).
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-deck-project-rows
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import {
  ARCHIVED_DECK_PROJECT,
  ARCHIVED_PROJECT_SLOT,
  type ArchivedDeckProjectRow,
} from "./archive-deck-projects";
import { noneBeforeTheTable } from "./none-before-the-table";

/** @returns the projects with their decided slots, none before their tables exist */
export async function readDeckProjectRows(
  userId: string
): Promise<readonly ArchivedDeckProjectRow[]> {
  const projects = await noneBeforeTheTable(
    prisma.deckProject.findMany({
      where: { userId },
      select: ARCHIVED_DECK_PROJECT,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
  );
  if (projects.length === 0) return [];
  const slots = await prisma.projectSlot.findMany({
    where: { projectId: { in: projects.map(({ id }) => id) } },
    select: ARCHIVED_PROJECT_SLOT,
    orderBy: { key: "asc" },
  });
  const slotsOf = Map.groupBy(slots, ({ projectId }) => projectId);
  return projects.map((project) => ({
    ...project,
    slots: slotsOf.get(project.id) ?? [],
  }));
}
