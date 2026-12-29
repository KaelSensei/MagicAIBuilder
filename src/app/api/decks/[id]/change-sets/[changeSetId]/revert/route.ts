/**
 * POST takes one reviewed change set of a deck back (I-58 slice 16, requirement 7.5).
 *
 * Deck building. The deck's owner only. A deck that changed since the version named is answered 409
 * with what a revert would now do; nothing is written until the player accepts that by naming its
 * version. Asked again once it is done, it answers success and writes nothing.
 *
 * @module api/decks/[id]/change-sets/[changeSetId]/revert
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_CHANGE_SET_BYTES } from "@/lib/api/change-set-answers";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import { STALE_DECK_ERROR } from "@/lib/api/versioned-deck-write";
import { requireDeckOwner } from "@/lib/auth/helpers";
import type { RevertResult } from "@/lib/deck/change-set/change-set-use-cases";
import { revertDeckChangeSet } from "@/lib/deck/change-set/change-sets.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { revertChangeSetSchema } from "@/lib/validation/change-set";

/** POST — 200 `{ kept }`, the lines left as they are; 409 `{ error, preview }`; 404 when it is gone. */
export async function POST(
  request: Request,
  { params }: RouteParams<"id" | "changeSetId">
): Promise<NextResponse> {
  const { id: deckId, changeSetId } = await params;
  try {
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;

    const budget = await checkRateLimit("deck-change-set", ownership.userId);
    if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

    const body = await readJsonBodyWithin(request, MAX_CHANGE_SET_BYTES);
    if (!body.ok) return body.response;
    const parsed = revertChangeSetSchema.safeParse(body.value);
    if (!parsed.success) {
      return jsonError(400, "Invalid request body", {
        details: z.flattenError(parsed.error),
      });
    }
    return revertResponse(
      await revertDeckChangeSet({ deckId, changeSetId, ...parsed.data })
    );
  } catch (error) {
    logRouteFailure(
      error,
      "POST /api/decks/:id/change-sets/:changeSetId/revert"
    );
    return jsonError(500, "Failed to take the change set back");
  }
}

function revertResponse(result: RevertResult): NextResponse {
  switch (result.kind) {
    case "reverted":
      return NextResponse.json({ kept: result.kept });
    case "changed":
      return jsonError(409, STALE_DECK_ERROR, { preview: result.preview });
    case "not-found":
      return jsonError(404, "Change set not found");
    default: {
      const unknown: never = result;
      return unknown;
    }
  }
}
