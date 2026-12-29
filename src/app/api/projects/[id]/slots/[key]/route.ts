/**
 * `/api/projects/[id]/slots/[key]`: what the player decides for one slot (I-113 slice 2).
 *
 * Deck building context. It writes the project and never a deck.
 *
 * @module api/projects/[id]/slots/[key]
 */
import { projectSlotHandlers } from "@/app/api/projects/project-handlers";
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckProjects } from "@/lib/deck/projects/deck-projects.server";
import { checkRateLimit } from "@/lib/rate-limit";

const handlers = projectSlotHandlers({
  requireAuth,
  projects: deckProjects,
  spendEdit: (userId) => checkRateLimit("deck-project-edit", userId),
  spendPlan: (userId) => checkRateLimit("deck-project-plan", userId),
});

/** PATCH …/slots/WU: `{ "kind": "pin", "deckId": "…" }`, a plan or a skip (`SlotRequest`). */
export async function PATCH(
  request: Request,
  context: RouteParams<"id" | "key">
) {
  return handlers.PATCH(request, context);
}
