/**
 * `/api/projects`: the signed-in player's private deck projects (I-113 slice 2).
 *
 * Deck building context. Session only: nobody else can read one, and no route shares one.
 *
 * @module api/projects
 */
import { requireAuth } from "@/lib/auth/helpers";
import { deckProjects } from "@/lib/deck/projects/deck-projects.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { projectsHandlers } from "./project-handlers";

const handlers = projectsHandlers({
  requireAuth,
  projects: deckProjects,
  spendRead: (userId) => checkRateLimit("deck-project-read", userId),
  spendEdit: (userId) => checkRateLimit("deck-project-edit", userId),
});

/** GET /api/projects: `{ "projects": ProjectSummary[] }`, the first created first. */
export async function GET() {
  return handlers.GET();
}

/** POST /api/projects: `{ "name": "One of each", "template": "identities32" }`. */
export async function POST(request: Request) {
  return handlers.POST(request);
}
