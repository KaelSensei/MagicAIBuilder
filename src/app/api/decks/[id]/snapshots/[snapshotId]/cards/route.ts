/**
 * The cards of a saved version, to compare with a build. The answer is in
 * `snapshot-cards-handler.ts`.
 *
 * Deck building. The deck's owner only.
 *
 * @module api/decks/[id]/snapshots/[snapshotId]/cards
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { deckBuildPorts } from "@/lib/deck/builds/deck-builds.server";
import { readSnapshotCards } from "./snapshot-cards-handler";

const read = readSnapshotCards({ store: deckBuildPorts.store, requireAuth });

/** GET /api/decks/[id]/snapshots/[snapshotId]/cards */
export async function GET(
  request: Request,
  context: RouteParams<"id" | "snapshotId">
) {
  return read(request, context);
}
