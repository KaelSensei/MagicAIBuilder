/**
 * The decks and the acquisition plan of a player, from PostgreSQL (I-56 slice 2).
 *
 * Collection context, Prisma adapter of `plan-reader.ts`, on the plan that
 * `prisma-acquisition-plan.ts` reads for the collection page.
 *
 * @module collection/wanted/fill/prisma-plan-reader
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { readAcquisitionPlan } from "@/lib/collection/prisma-acquisition-plan";
import type { PlanReader } from "./plan-reader";

/** @param client - the application's Prisma client, or a test's */
export const prismaPlanReader = (client: PrismaClient): PlanReader => ({
  decks: (userId) =>
    client.deck.findMany({
      where: { userId },
      select: { id: true, name: true },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    }),
  missing: async (userId, deckIds) =>
    (await readAcquisitionPlan(client, userId, deckIds))?.items ?? null,
});
