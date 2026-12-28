/**
 * One build of a deck (I-55 slice 2): GET resolves it, PATCH changes what is said of it, DELETE
 * removes it. The answers are in `../builds-handler.ts`.
 *
 * Deck building. The deck's owner only.
 *
 * @module api/decks/[id]/builds/[buildId]
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";
import { forgetSharePage } from "@/lib/deck/forget-share-page";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  deleteBuild,
  editBuild,
  readBuild,
} from "@/app/api/decks/[id]/builds/builds-handler";

const ports = {
  ...deckBuildPorts,
  requireAuth,
  writeBudget: (userId: string) => checkRateLimit("deck-build", userId),
  forgetSharePage,
};
const read = readBuild(ports);
const edit = editBuild(ports);
const remove = deleteBuild(ports);

type Context = RouteParams<"id" | "buildId">;

/** GET /api/decks/[id]/builds/[buildId] */
export async function GET(request: Request, context: Context) {
  return read(request, context);
}

/** PATCH /api/decks/[id]/builds/[buildId] */
export async function PATCH(request: Request, context: Context) {
  return edit(request, context);
}

/** DELETE /api/decks/[id]/builds/[buildId] */
export async function DELETE(request: Request, context: Context) {
  return remove(request, context);
}
