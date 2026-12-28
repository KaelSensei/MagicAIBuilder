/**
 * Every card of a saved version, zone by zone, for a comparison with a build (I-55 3.8). The
 * version's own route answers the played cards only.
 *
 * Deck building, HTTP edge, on the ports the route gives it. The deck's owner only: a deck or a
 * version of somebody else answers the same 404 as one that does not exist.
 *
 * @module api/decks/[id]/snapshots/[snapshotId]/cards/snapshot-cards-handler
 */
import { NextResponse } from "next/server";
import {
  forPlayer,
  type PlayerPorts,
} from "@/app/api/decks/[id]/builds/build-http";
import { jsonError, type RouteParams } from "@/lib/api/route-kit";
import type { DeckBuildStore } from "@/lib/deck/builds/deck-build-store";
import { readVersionCards } from "@/lib/deck/builds/deck-build-use-cases";

/** What the handler needs of the app. */
export interface SnapshotCardsPorts extends PlayerPorts {
  readonly store: Pick<DeckBuildStore, "readMain" | "readSnapshot">;
}

/** GET /api/decks/[id]/snapshots/[snapshotId]/cards — `{ cards }`, without the private notes. */
export const readSnapshotCards =
  (ports: SnapshotCardsPorts) =>
  (_request: Request, { params }: RouteParams<"id" | "snapshotId">) =>
    forPlayer(
      ports,
      "GET /api/decks/:id/snapshots/:snapshotId/cards",
      async (userId) => {
        const { id: deckId, snapshotId } = await params;
        const cards = await readVersionCards(
          { userId, deckId },
          snapshotId,
          ports.store
        );
        return cards
          ? NextResponse.json({ cards })
          : jsonError(404, "Snapshot not found");
      }
    );
