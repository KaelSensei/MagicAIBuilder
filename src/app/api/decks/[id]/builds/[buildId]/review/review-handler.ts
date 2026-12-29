/**
 * The handler that reviews a build, on the ports the route gives it (I-55 4.4, 4.6).
 *
 * Deck building, HTTP edge. The deck's owner only.
 *
 * @module api/decks/[id]/builds/[buildId]/review/review-handler
 */
import { NextResponse } from "next/server";
import {
  buildNotFound,
  editRefused,
  forPlayer,
  overBudget,
  readBody,
  type Budget,
  type PlayerPorts,
} from "@/app/api/decks/[id]/builds/build-http";
import { jsonError, type RouteParams } from "@/lib/api/route-kit";
import { STALE_DECK_ERROR } from "@/lib/api/versioned-deck-write";
import type { DeckBuildStore } from "@/lib/deck/builds/deck-build-store";
import {
  markBuildReviewed,
  reviewDeckBuild,
} from "@/lib/deck/builds/deck-build-review-use-cases";
import { reviewBuildSchema } from "@/lib/validation/deck-build";

/** What the handler needs of the app. */
export interface ReviewBuildPorts extends PlayerPorts {
  readonly store: Pick<DeckBuildStore, "editCards" | "markReviewed">;
  readonly cardsBudget: Budget;
  /** The clock, to name a version saved for the review. */
  readonly now: () => Date;
}

/** Largest body read: a decision is a few words, or one card with its text, about 2 KiB. */
const MAX_BODY_BYTES = 768 * 1024;

/**
 * POST /api/decks/[id]/builds/[buildId]/review — either `{ decisions }`, answered `{ changes }`:
 * every change of the build once the choices are made; or `{ reviewed: true }`, answered
 * `{ reviewedSnapshotId }`: the saved version with the main build just reviewed. Each is one
 * transaction, and safe to send again. 409 `main-changed` for another main build than the one
 * named, 409 `held` when a change still waits for a choice, 422 when a choice cannot be made.
 */
export const reviewBuildRoute =
  (ports: ReviewBuildPorts) =>
  (request: Request, { params }: RouteParams<"id" | "buildId">) =>
    forPlayer(
      ports,
      "POST /api/decks/:id/builds/:buildId/review",
      async (userId) => {
        const { id: deckId, buildId } = await params;
        const tooMany = await overBudget(ports.cardsBudget, userId);
        if (tooMany) return tooMany;
        const read = await readBody(request, reviewBuildSchema, MAX_BODY_BYTES);
        if ("refusal" in read) return read.refusal;

        const { body } = read;
        const { mainFingerprint } = body;
        const build = { userId, deckId, buildId };
        const result =
          "decisions" in body
            ? await reviewDeckBuild(
                { build, decisions: body.decisions, mainFingerprint },
                ports.store
              )
            : await markBuildReviewed(
                { build, mainFingerprint, reviewedAt: ports.now() },
                ports.store
              );
        switch (result.kind) {
          case "edited":
            return NextResponse.json({ changes: result.changes });
          case "reviewed":
            return NextResponse.json({ reviewedSnapshotId: result.snapshotId });
          case "stale":
            return jsonError(409, STALE_DECK_ERROR, { reason: "main-changed" });
          case "not-found":
            return buildNotFound();
          case "refused":
            return editRefused(result);
          default: {
            const unknown: never = result;
            return unknown;
          }
        }
      }
    );
