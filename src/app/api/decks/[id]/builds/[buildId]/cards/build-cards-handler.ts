/**
 * The handler that edits a build's cards, on the ports the route gives it.
 *
 * Deck building, HTTP edge. The deck's owner only.
 *
 * @module api/decks/[id]/builds/[buildId]/cards/build-cards-handler
 */
import { NextResponse } from "next/server";
import { jsonError, type RouteParams } from "@/lib/api/route-kit";
import { STALE_DECK_ERROR } from "@/lib/api/versioned-deck-write";
import {
  buildNotFound,
  forPlayer,
  overBudget,
  readBody,
  type Budget,
  type PlayerPorts,
} from "@/app/api/decks/[id]/builds/build-http";
import type { DeckBuildStore } from "@/lib/deck/builds/deck-build-store";
import { editBuildCards } from "@/lib/deck/builds/deck-build-use-cases";
import { editBuildCardsSchema } from "@/lib/validation/deck-build";

/** What the handler needs of the app. */
export interface EditBuildCardsPorts extends PlayerPorts {
  readonly store: DeckBuildStore;
  readonly cardsBudget: Budget;
}

/** Largest body read: a saved list may bring 150 cards with their text, about 2 KiB each. */
const MAX_BODY_BYTES = 768 * 1024;

/**
 * PATCH /api/decks/[id]/builds/[buildId]/cards — `{ changes }`, every change of the build after the
 * edits. All the edits are stored or none: 409 `main-changed` when they were made against another
 * main build; 422 with the `reason` and the card, or the slot, of the edit that cannot be made.
 * The same edits sent twice store the same build.
 */
export const editBuildCardsRoute =
  (ports: EditBuildCardsPorts) =>
  (request: Request, { params }: RouteParams<"id" | "buildId">) =>
    forPlayer(
      ports,
      "PATCH /api/decks/:id/builds/:buildId/cards",
      async (userId) => {
        const { id: deckId, buildId } = await params;
        const tooMany = await overBudget(ports.cardsBudget, userId);
        if (tooMany) return tooMany;
        const read = await readBody(
          request,
          editBuildCardsSchema,
          MAX_BODY_BYTES
        );
        if ("refusal" in read) return read.refusal;

        const build = { userId, deckId, buildId };
        const result = await editBuildCards(
          { build, ...read.body },
          ports.store
        );
        switch (result.kind) {
          case "edited":
            return NextResponse.json({ changes: result.changes });
          case "stale":
            return jsonError(409, STALE_DECK_ERROR, { reason: "main-changed" });
          case "not-found":
            return buildNotFound();
          case "refused": {
            const { reason, subject } = result;
            return jsonError(422, "The build cannot be edited so", {
              reason,
              subject,
            });
          }
          default: {
            const unknown: never = result;
            return unknown;
          }
        }
      }
    );
