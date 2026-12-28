/**
 * The handlers of the deck build routes, on the ports the routes give them, so that their tests run
 * the real use cases on an in-memory store.
 *
 * Deck building, HTTP edge. The deck's owner only: a deck or a build of somebody else answers the
 * same 404 as one that does not exist. These answers hold private builds (I-55 9.1), so none is cached.
 *
 * @module api/decks/[id]/builds/builds-handler
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  type RouteParams,
} from "@/lib/api/route-kit";
import { STALE_DECK_ERROR } from "@/lib/api/versioned-deck-write";
import { CardLookupError } from "@/lib/deck/card-lookup-error";
import {
  MAX_BUILDS_PER_DECK,
  MAX_CHANGES_PER_BUILD,
} from "@/lib/deck/builds/build-limits";
import { readBuildCards } from "@/lib/deck/builds/deck-build-cards";
import { listDeckBuilds } from "@/lib/deck/builds/deck-build-list";
import {
  createDeckBuild,
  readDeckBuild,
  type CreateBuildResult,
  type DeckBuildPorts,
} from "@/lib/deck/builds/deck-build-use-cases";
import {
  createBuildSchema,
  editBuildSchema,
} from "@/lib/validation/deck-build";
import {
  buildNotFound,
  forPlayer,
  overBudget,
  readBody,
  type Budget,
  type PlayerPorts,
} from "./build-http";

/** What the handlers need of the app. */
export interface BuildRoutePorts extends DeckBuildPorts, PlayerPorts {
  /** Spent by every write. */
  readonly writeBudget: Budget;
}

/** What a change of a build as others read it needs besides. */
export interface ChangeBuildPorts extends BuildRoutePorts {
  /** Drops the share page kept for the deck, so that a build hidden or deleted leaves it at once (9.1). */
  readonly forgetSharePage: (deckId: string) => Promise<void>;
}

/** What the creation needs besides. */
export interface CreateBuildPorts extends BuildRoutePorts {
  /** Spent by a pasted list, which asks Scryfall. */
  readonly listBudget: Budget;
}

/** Largest body read: a full pasted list in Japanese, three bytes a character, fits. */
const MAX_BODY_BYTES = 128 * 1024;

const deckNotFound = () => jsonError(404, "Deck not found");
const nameTaken = () =>
  jsonError(409, "Another build of this deck has this name", {
    reason: "name-taken",
  });

/** GET /api/decks/[id]/builds — `{ mainFingerprint, format, main, builds }`, by position. */
export const listBuilds =
  (ports: BuildRoutePorts) =>
  (_request: Request, { params }: RouteParams<"id">) =>
    forPlayer(ports, "GET /api/decks/:id/builds", async (userId) => {
      const { id: deckId } = await params;
      const list = await listDeckBuilds({ userId, deckId }, ports.store);
      return list ? NextResponse.json(list) : deckNotFound();
    });

/** GET /api/decks/[id]/build-cards — `{ main, builds: [{ id, changes }] }`, for the figures of each. */
export const listBuildCards =
  (ports: Pick<BuildRoutePorts, "requireAuth" | "store">) =>
  (_request: Request, { params }: RouteParams<"id">) =>
    forPlayer(ports, "GET /api/decks/:id/build-cards", async (userId) => {
      const { id: deckId } = await params;
      const cards = await readBuildCards({ userId, deckId }, ports.store);
      return cards ? NextResponse.json(cards) : deckNotFound();
    });

/**
 * POST /api/decks/[id]/builds — 201 `{ build, printingsNotFound }`. Every refusal stored nothing
 * and names its `reason`: 409 when the main build changed, the name is taken or the deck has its
 * 50 builds; 404 for a snapshot or a source deck the player does not have; 422 for cards that make
 * no build; 424 when Scryfall did not answer.
 */
export const createBuild =
  (ports: CreateBuildPorts) =>
  (request: Request, { params }: RouteParams<"id">) =>
    forPlayer(ports, "POST /api/decks/:id/builds", async (userId) => {
      const { id: deckId } = await params;
      const tooMany = await overBudget(ports.writeBudget, userId);
      if (tooMany) return tooMany;
      const read = await readBody(request, createBuildSchema, MAX_BODY_BYTES);
      if ("refusal" in read) return read.refusal;

      const { source, mainFingerprint, ...details } = read.body;
      if (source.kind === "list") {
        const tooManyLists = await overBudget(ports.listBudget, userId);
        if (tooManyLists) return tooManyLists;
      }
      const deck = { userId, deckId };
      try {
        return createdResponse(
          await createDeckBuild(
            { deck, details, source, mainFingerprint },
            ports
          )
        );
      } catch (error) {
        if (!(error instanceof CardLookupError)) throw error;
        logRouteFailure(error, "POST /api/decks/:id/builds");
        return jsonError(424, "The cards could not be looked up", {
          reason: "no-card-data",
        });
      }
    });

function createdResponse(result: CreateBuildResult): NextResponse {
  switch (result.kind) {
    case "created": {
      const { build, printingsNotFound } = result;
      return NextResponse.json({ build, printingsNotFound }, { status: 201 });
    }
    case "not-found":
      return deckNotFound();
    case "snapshot-not-found":
      return jsonError(404, "Snapshot not found");
    case "source-deck-not-found":
      return jsonError(404, "The other deck was not found", {
        reason: result.kind,
      });
    case "same-deck":
      return jsonError(422, "A deck cannot be a build of itself", {
        reason: result.kind,
      });
    case "other-format":
      return jsonError(422, "The other deck has another format", {
        reason: result.kind,
      });
    case "stale":
      return jsonError(409, STALE_DECK_ERROR, { reason: "main-changed" });
    case "name-taken":
      return nameTaken();
    case "too-many-builds":
      return jsonError(409, "This deck has as many builds as it can hold", {
        reason: result.kind,
        limit: MAX_BUILDS_PER_DECK,
      });
    case "too-many-changes":
      return jsonError(422, "This list differs too much from the main build", {
        reason: result.kind,
        changes: result.changes,
        limit: MAX_CHANGES_PER_BUILD,
      });
    case "empty-list":
      return jsonError(422, "The list names no card", { reason: result.kind });
    case "unread-lines": {
      const { kind: reason, unknownCards, unreadLines } = result;
      return jsonError(422, "Some lines name no known card", {
        reason,
        unknownCards,
        unreadLines,
      });
    }
    case "swaps-do-not-fit":
      return jsonError(422, "The main build cannot follow these swaps", {
        reason: result.kind,
        lines: result.lines,
      });
    default: {
      const unknown: never = result;
      return unknown;
    }
  }
}

type BuildParams = RouteParams<"id" | "buildId">;

/** GET /api/decks/[id]/builds/[buildId] — the build resolved against the main build now. */
export const readBuild =
  (ports: BuildRoutePorts) =>
  (_request: Request, { params }: BuildParams) =>
    forPlayer(ports, "GET /api/decks/:id/builds/:buildId", async (userId) => {
      const { id: deckId, buildId } = await params;
      const build = await readDeckBuild(
        { userId, deckId, buildId },
        ports.store
      );
      return build ? NextResponse.json(build) : buildNotFound();
    });

/** PATCH /api/decks/[id]/builds/[buildId] — its name, description, brackets or marks; never its cards. */
export const editBuild =
  (ports: ChangeBuildPorts) =>
  (request: Request, { params }: BuildParams) =>
    forPlayer(ports, "PATCH /api/decks/:id/builds/:buildId", async (userId) => {
      const { id: deckId, buildId } = await params;
      const tooMany = await overBudget(ports.writeBudget, userId);
      if (tooMany) return tooMany;
      const read = await readBody(request, editBuildSchema, MAX_BODY_BYTES);
      if ("refusal" in read) return read.refusal;

      const build = { userId, deckId, buildId };
      const edited = await ports.store.edit(build, read.body);
      switch (edited) {
        case "edited":
          await ports.forgetSharePage(deckId);
          return NextResponse.json({ success: true });
        case "name-taken":
          return nameTaken();
        case "not-found":
          return buildNotFound();
        default: {
          const unknown: never = edited;
          return unknown;
        }
      }
    });

/** DELETE /api/decks/[id]/builds/[buildId] — the build and its changes; the deck stays as it is. */
export const deleteBuild =
  (ports: ChangeBuildPorts) =>
  (_request: Request, { params }: BuildParams) =>
    forPlayer(
      ports,
      "DELETE /api/decks/:id/builds/:buildId",
      async (userId) => {
        const { id: deckId, buildId } = await params;
        const tooMany = await overBudget(ports.writeBudget, userId);
        if (tooMany) return tooMany;
        const removed = await ports.store.remove({ userId, deckId, buildId });
        if (removed === "not-found") return buildNotFound();
        await ports.forgetSharePage(deckId);
        return NextResponse.json({ success: true });
      }
    );
