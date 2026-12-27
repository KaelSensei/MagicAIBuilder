/**
 * The handlers of the deck build routes, on the ports the routes give them, so that their tests run
 * the real use cases on an in-memory store.
 *
 * Deck building, HTTP edge. The deck's owner only: a deck or a build of somebody else answers the
 * same 404 as one that does not exist. Builds are private (I-55 9.1), so no answer is cached.
 *
 * @module api/decks/[id]/builds/builds-handler
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import { STALE_DECK_ERROR } from "@/lib/api/versioned-deck-write";
import type { requireAuth } from "@/lib/auth/helpers";
import { CardLookupError } from "@/lib/deck/card-lookup-error";
import {
  MAX_BUILDS_PER_DECK,
  MAX_CHANGES_PER_BUILD,
} from "@/lib/deck/builds/build-limits";
import {
  createDeckBuild,
  listDeckBuilds,
  readDeckBuild,
  type CreateBuildResult,
  type DeckBuildPorts,
} from "@/lib/deck/builds/deck-build-use-cases";
import type { checkRateLimit } from "@/lib/rate-limit";
import {
  createBuildSchema,
  editBuildSchema,
} from "@/lib/validation/deck-build";

type Budget = (userId: string) => ReturnType<typeof checkRateLimit>;

/** What the handlers need of the app. */
export interface BuildRoutePorts extends DeckBuildPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
  /** Spent by every write. */
  readonly writeBudget: Budget;
}

/** What the creation needs besides. */
export interface CreateBuildPorts extends BuildRoutePorts {
  /** Spent by a pasted list, which asks Scryfall. */
  readonly listBudget: Budget;
}

/** Largest body read: a full pasted list in Japanese, three bytes a character, fits. */
const MAX_BODY_BYTES = 128 * 1024;

/** Runs a handler for the signed-in player; the answer is never cached, whatever it is. */
async function forPlayer(
  ports: Pick<BuildRoutePorts, "requireAuth">,
  route: string,
  handle: (userId: string) => Promise<NextResponse>
): Promise<NextResponse> {
  const answer = async () => {
    try {
      const auth = await ports.requireAuth();
      return auth.error ?? (await handle(auth.session.user.id));
    } catch (error) {
      logRouteFailure(error, route);
      return jsonError(500, "The build could not be read or saved");
    }
  };
  const response = await answer();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** The 429 when a budget is spent, else null. */
async function overBudget(
  budget: Budget,
  userId: string
): Promise<NextResponse | null> {
  const spent = await budget(userId);
  return spent.allowed ? null : rateLimitResponse(spent, "Too many requests");
}

/** A body that passes its schema, or the answer that refuses it. */
async function readBody<Body>(
  request: Request,
  schema: z.ZodType<Body>
): Promise<{ readonly body: Body } | { readonly refusal: NextResponse }> {
  const read = await readJsonBodyWithin(request, MAX_BODY_BYTES);
  if (!read.ok) return { refusal: read.response };
  const parsed = schema.safeParse(read.value);
  if (parsed.success) return { body: parsed.data };
  const details = z.flattenError(parsed.error);
  return { refusal: jsonError(400, "Invalid request body", { details }) };
}

const deckNotFound = () => jsonError(404, "Deck not found");
const buildNotFound = () => jsonError(404, "Build not found");
const nameTaken = () =>
  jsonError(409, "Another build of this deck has this name", {
    reason: "name-taken",
  });

/** GET /api/decks/[id]/builds — `{ mainFingerprint, builds }`, by position. */
export const listBuilds =
  (ports: BuildRoutePorts) =>
  (_request: Request, { params }: RouteParams<"id">) =>
    forPlayer(ports, "GET /api/decks/:id/builds", async (userId) => {
      const { id: deckId } = await params;
      const list = await listDeckBuilds({ userId, deckId }, ports.store);
      return list ? NextResponse.json(list) : deckNotFound();
    });

/**
 * POST /api/decks/[id]/builds — 201 `{ build, printingsNotFound }`. Every refusal stored nothing
 * and names its `reason`: 409 when the main build changed, the name is taken or the deck has its
 * 50 builds; 422 for cards that make no build; 424 when Scryfall did not answer.
 */
export const createBuild =
  (ports: CreateBuildPorts) =>
  (request: Request, { params }: RouteParams<"id">) =>
    forPlayer(ports, "POST /api/decks/:id/builds", async (userId) => {
      const { id: deckId } = await params;
      const tooMany = await overBudget(ports.writeBudget, userId);
      if (tooMany) return tooMany;
      const read = await readBody(request, createBuildSchema);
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

/** PATCH /api/decks/[id]/builds/[buildId] — its name, description or brackets; never its cards. */
export const editBuild =
  (ports: BuildRoutePorts) =>
  (request: Request, { params }: BuildParams) =>
    forPlayer(ports, "PATCH /api/decks/:id/builds/:buildId", async (userId) => {
      const { id: deckId, buildId } = await params;
      const tooMany = await overBudget(ports.writeBudget, userId);
      if (tooMany) return tooMany;
      const read = await readBody(request, editBuildSchema);
      if ("refusal" in read) return read.refusal;

      const build = { userId, deckId, buildId };
      const edited = await ports.store.edit(build, read.body);
      switch (edited) {
        case "edited":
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
  (ports: BuildRoutePorts) =>
  (_request: Request, { params }: BuildParams) =>
    forPlayer(
      ports,
      "DELETE /api/decks/:id/builds/:buildId",
      async (userId) => {
        const { id: deckId, buildId } = await params;
        const tooMany = await overBudget(ports.writeBudget, userId);
        if (tooMany) return tooMany;
        const removed = await ports.store.remove({ userId, deckId, buildId });
        return removed === "removed"
          ? NextResponse.json({ success: true })
          : buildNotFound();
      }
    );
