/**
 * `/api/projects/[id]`: one deck project of the signed-in player (I-113 slice 2).
 *
 * Deck building context. Another player's project answers as one that does not exist.
 *
 * @module api/projects/[id]
 */
import { projectHandlers } from "@/app/api/projects/project-handlers";
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckProjects } from "@/lib/deck/projects/deck-projects.server";
import { checkRateLimit } from "@/lib/rate-limit";

const handlers = projectHandlers({
  requireAuth,
  projects: deckProjects,
  spendRead: (userId) => checkRateLimit("deck-project-read", userId),
  spendEdit: (userId) => checkRateLimit("deck-project-edit", userId),
});

/** GET /api/projects/[id]: `ProjectView`, each slot with what it holds now. */
export async function GET(request: Request, context: RouteParams<"id">) {
  return handlers.GET(request, context);
}

/** PATCH /api/projects/[id]: `{ "name": "Thirty-two" }`. */
export async function PATCH(request: Request, context: RouteParams<"id">) {
  return handlers.PATCH(request, context);
}

/** DELETE /api/projects/[id]: 204, the second time too. No deck changes. */
export async function DELETE(request: Request, context: RouteParams<"id">) {
  return handlers.DELETE(request, context);
}
