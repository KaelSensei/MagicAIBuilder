/**
 * One saved version of the owner's deck: GET answers its name and the cards it
 * plays, for the deck to be compared with (I-82) or the version to be
 * playtested (I-07), and DELETE removes it. The route checks the owner and
 * maps the result of `deckSnapshots`
 * (`lib/deck/snapshot-use-cases.ts`) to a status.
 *
 * Only the owner reads a snapshot, even of a public or shared deck, and the
 * answer holds no private note of its cards (`playedSnapshotCards`).
 */
import { NextResponse } from "next/server";
import { requireDeckOwner } from "@/lib/auth/helpers";
import { logger } from "@/lib/logger";
import { deckSnapshots } from "@/lib/deck/snapshot-use-cases.server";
import type {
  DeleteSnapshotResult,
  ReadPlayedCardsResult,
} from "@/lib/deck/snapshot-use-cases";
import {
  jsonError,
  logRouteFailure,
  type RouteParams,
} from "@/lib/api/route-kit";

function readResponse(result: ReadPlayedCardsResult): NextResponse {
  switch (result.kind) {
    case "read":
      return NextResponse.json({ name: result.name, cards: result.cards });
    case "snapshot-not-found":
      return jsonError(404, "Snapshot not found");
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
}

function deleteResponse(result: DeleteSnapshotResult): NextResponse {
  switch (result.kind) {
    case "deleted":
      return NextResponse.json({ success: true });
    case "snapshot-not-found":
      return NextResponse.json({ error: "Snapshot not found" }, { status: 404 });
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
}

// GET /api/decks/[id]/snapshots/[snapshotId] — the snapshot's name and the cards it plays
export async function GET(
  _req: Request,
  { params }: RouteParams<"id" | "snapshotId">
) {
  const { id, snapshotId } = await params;
  try {
    const ownership = await requireDeckOwner(id);
    if (ownership.error) return ownership.error;

    return readResponse(
      await deckSnapshots.readPlayedCards({ deckId: id, snapshotId })
    );
  } catch (error) {
    logRouteFailure(error, "GET /api/decks/:id/snapshots/:snapshotId");
    return jsonError(500, "Failed to read snapshot");
  }
}

// DELETE /api/decks/[id]/snapshots/[snapshotId] — delete a snapshot
export async function DELETE(
  _req: Request,
  { params }: RouteParams<"id" | "snapshotId">
) {
  const { id, snapshotId } = await params;
  try {
    const ownership = await requireDeckOwner(id);
    if (ownership.error) return ownership.error;

    return deleteResponse(await deckSnapshots.deleteSnapshot({ deckId: id, snapshotId }));
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "DELETE /api/decks/:id/snapshots/:snapshotId");
    return NextResponse.json({ error: "Failed to delete snapshot" }, { status: 500 });
  }
}
