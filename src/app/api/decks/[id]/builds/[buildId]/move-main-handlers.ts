/**
 * The handlers that move the main build from one of its builds, on the ports the routes give them
 * (I-55 5.1, 5.3).
 *
 * Deck building, HTTP edge. The deck's owner only. Each request names the lists its preview was
 * made from (`listsFingerprint` of `GET …/build-cards`), and is one transaction or nothing.
 *
 * @module api/decks/[id]/builds/[buildId]/move-main-handlers
 */
import { NextResponse } from "next/server";
import type { z } from "zod";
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
import type {
  DeckBuildStore,
  MainRewriteResult,
  PlayerBuild,
} from "@/lib/deck/builds/deck-build-store";
import {
  makeBuildMain,
  promoteChanges,
  undoPromotion,
  type PromotionRefusal,
} from "@/lib/deck/builds/deck-build-move-use-cases";
import type { MainFromBuildRefusal } from "@/lib/deck/builds/main-move";
import {
  makeMainSchema,
  promoteChangesSchema,
} from "@/lib/validation/deck-build";

/** What the handlers need of the app. */
export interface MoveMainPorts extends PlayerPorts {
  readonly store: Pick<DeckBuildStore, "rewriteMain" | "readSnapshot">;
  readonly writeBudget: Budget;
  /** The clock, to name the version that keeps the main build of before. */
  readonly now: () => Date;
}

/** Largest body read: 150 lines, each its name and its zone. */
const MAX_BODY_BYTES = 64 * 1024;

type Context = RouteParams<"id" | "buildId">;

/** One of the two moves: its route, its body, and what it does. */
interface Move<Body, Refusal> {
  readonly route: string;
  readonly schema: z.ZodType<Body>;
  readonly make: (
    build: PlayerBuild,
    body: Body
  ) => Promise<MainRewriteResult<Refusal>>;
  readonly refused: (refusal: Refusal) => NextResponse;
}

const moveRoute =
  <Body, Refusal>(ports: MoveMainPorts, move: Move<Body, Refusal>) =>
  (request: Request, { params }: Context) =>
    forPlayer(ports, move.route, async (userId) => {
      const { id: deckId, buildId } = await params;
      const tooMany = await overBudget(ports.writeBudget, userId);
      if (tooMany) return tooMany;
      const read = await readBody(request, move.schema, MAX_BODY_BYTES);
      if ("refusal" in read) return read.refusal;

      const result = await move.make({ userId, deckId, buildId }, read.body);
      switch (result.kind) {
        case "rewritten": {
          const { snapshotId, listsFingerprint } = result;
          return NextResponse.json({ snapshotId, listsFingerprint });
        }
        case "refused":
          return move.refused(result.refusal);
        case "stale":
          return jsonError(409, STALE_DECK_ERROR, { reason: "main-changed" });
        case "not-found":
          return buildNotFound();
        default: {
          const unknown: never = result;
          return unknown;
        }
      }
    });

const nothingToMove = () =>
  jsonError(422, "The main build has these cards already", {
    reason: "no-change",
  });

/**
 * POST /api/decks/[id]/builds/[buildId]/promote — either `{ places }`, the changes to give to the
 * main build, answered with the version that keeps the main build of before; or `{ undo }`, that
 * version, to take the promotion back. 409 `main-changed` when any list of the deck is not the one
 * named, 409 `held` while a change waits for a choice, 422 for what the deck's rules refuse.
 */
export const promoteRoute = (ports: MoveMainPorts) =>
  moveRoute(ports, {
    route: "POST /api/decks/:id/builds/:buildId/promote",
    schema: promoteChangesSchema,
    make: (build, body) =>
      "undo" in body
        ? undoPromotion(
            {
              build,
              listsFingerprint: body.listsFingerprint,
              snapshotId: body.undo,
            },
            ports.store
          )
        : promoteChanges(
            { build, ...body, promotedAt: ports.now() },
            ports.store
          ),
    refused: (refusal: PromotionRefusal) =>
      refusal.kind === "refused" ? editRefused(refusal) : nothingToMove(),
  });

/**
 * POST /api/decks/[id]/builds/[buildId]/make-main — the build's cards become the main build, and
 * the old main build a build named `previousName`. 409 `main-changed` as above; 409 `review-first`
 * and 422 `too-many-changes` name the `builds` in the way; 409 `too-many-builds` leaves no room for
 * the old main build.
 */
export const makeMainRoute = (ports: MoveMainPorts) =>
  moveRoute(ports, {
    route: "POST /api/decks/:id/builds/:buildId/make-main",
    schema: makeMainSchema,
    make: (build, body) =>
      makeBuildMain({ build, ...body, madeAt: ports.now() }, ports.store),
    refused: makeMainRefused,
  });

function makeMainRefused(refusal: MainFromBuildRefusal): NextResponse {
  switch (refusal.kind) {
    case "review-first":
      return jsonError(409, "Some builds have changes to review first", {
        reason: refusal.kind,
        builds: refusal.builds,
      });
    case "too-many-changes":
      return jsonError(422, "Some builds would have too many changes", {
        reason: refusal.kind,
        builds: refusal.builds,
      });
    case "too-many-builds":
      return jsonError(409, "This deck has as many builds as it can hold", {
        reason: refusal.kind,
      });
    case "no-change":
      return nothingToMove();
    default: {
      const unknown: never = refusal;
      return unknown;
    }
  }
}
