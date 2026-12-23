/**
 * The handler of `POST /api/collection/import`, built on the ports the route
 * gives it, so its tests run the real use case on an in-memory store.
 *
 * Collection context, HTTP edge: it checks who calls and what they send, calls
 * one use case and maps its outcome. The player comes from the session only.
 *
 * | Answer | When                                                                     |
 * | ------ | ------------------------------------------------------------------------ |
 * | 200    | `{ created, changed }`: every change is stored                           |
 * | 400    | a body that is not a list of changes, or names one card twice            |
 * | 401    | a guest                                                                  |
 * | 409    | `reason: "collection-changed"`: the preview is out of date; or `"collection-full"` |
 * | 413    | a body over `MAX_IMPORT_BODY_BYTES`                                      |
 * | 429    | more than the route's imports per minute                                 |
 *
 * Every answer but 200 has written nothing.
 *
 * @module api/collection/import/handle-import
 */
import { NextResponse } from "next/server";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RateLimitDenial,
} from "@/lib/api/route-kit";
import {
  applyImport,
  type ImportOutcome,
} from "@/lib/collection/import/apply-import";
import { MAX_IMPORT_BODY_BYTES } from "@/lib/collection/import/import-changes";
import type { CollectionImportStore } from "@/lib/collection/import/import-store";
import { COLLECTION_FULL } from "@/lib/validation/collection";
import { importChangesSchema } from "@/lib/validation/collection-import";

/** What the handler needs of the app. */
export interface ImportHandlerPorts {
  /** The signed-in player, or the answer that refuses a guest. */
  readonly requireAuth: () => Promise<
    | {
        readonly session: { readonly user: { readonly id: string } };
        readonly error?: never;
      }
    | { readonly session?: never; readonly error: NextResponse }
  >;
  readonly store: CollectionImportStore;
  /** Counts one import of a player, or refuses it for coming too soon. */
  readonly admit: (
    userId: string
  ) =>
    | { readonly allowed: true }
    | ({ readonly allowed: false } & RateLimitDenial);
}

/** @returns the `POST` handler */
export function collectionImportHandler(
  ports: ImportHandlerPorts
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const auth = await ports.requireAuth();
      if (auth.error) return auth.error;
      return await importFor(auth.session.user.id, request, ports);
    } catch (error) {
      logRouteFailure(error, "POST /api/collection/import");
      return jsonError(500, "Failed to import the collection");
    }
  };
}

async function importFor(
  userId: string,
  request: Request,
  { admit, store }: ImportHandlerPorts
): Promise<Response> {
  const budget = admit(userId);
  if (!budget.allowed) return rateLimitResponse(budget, "Too many imports");

  const body = await readJsonBodyWithin(request, MAX_IMPORT_BODY_BYTES);
  if (!body.ok) return body.response;

  const changes = importChangesSchema.safeParse(body.value);
  if (!changes.success) {
    // The first few are enough to see what is wrong; 20,000 cards can each have one.
    const details = changes.error.issues
      .slice(0, 10)
      .map(({ message }) => message);
    return jsonError(400, "Invalid input", { details });
  }
  return outcomeResponse(
    await applyImport({ store, userId, changes: changes.data })
  );
}

function outcomeResponse(outcome: ImportOutcome): Response {
  switch (outcome.status) {
    case "saved":
      return NextResponse.json({
        created: outcome.created,
        changed: outcome.changed,
      });
    case "collection-changed":
      return jsonError(409, "The collection changed since the preview", {
        reason: outcome.status,
      });
    case "collection-full":
      return jsonError(409, COLLECTION_FULL, { reason: outcome.status });
    default: {
      const unknown: never = outcome;
      return unknown;
    }
  }
}
