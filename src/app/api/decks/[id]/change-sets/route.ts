/**
 * A deck's reviewed change sets (I-58 slice 16).
 *
 * POST applies what the player kept of a proposal, or one swap for an owned card, to the version they
 * reviewed: a saved version of the deck, every line and a record of them, or nothing. The same request sent twice is applied
 * once. GET answers the newest change set that can still be taken back.
 *
 * Deck building. The deck's owner only.
 *
 * @module api/decks/[id]/change-sets
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  changeSetAnswerOf,
  MAX_CHANGE_SET_BYTES,
} from "@/lib/api/change-set-answers";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import { staleDeckResponse } from "@/lib/api/versioned-deck-write";
import { requireDeckOwner } from "@/lib/auth/helpers";
import type { NewestChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import type { ApplyResult } from "@/lib/deck/change-set/change-set-use-cases";
import {
  applyCompletion,
  applySubstitute,
  newestDeckChangeSet,
} from "@/lib/deck/change-set/change-sets.server";
import type { CompletionRefusal } from "@/lib/deck/completion-change-set";
import { sanitizeDisplayName } from "@/lib/deck/display-name";
import { MAX_SNAPSHOT_NAME_LENGTH } from "@/lib/deck/snapshot-use-cases";
import { checkRateLimit } from "@/lib/rate-limit";
import { applyChangeSetSchema } from "@/lib/validation/change-set";

/** GET /api/decks/[id]/change-sets — `{ newest }`, null when nothing can be taken back. */
export async function GET(
  _request: Request,
  { params }: RouteParams<"id">
): Promise<NextResponse> {
  const { id: deckId } = await params;
  try {
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;

    const newest = await newestDeckChangeSet(deckId);
    const answer: NewestChangeSetAnswer = {
      newest: newest && {
        changeSet: changeSetAnswerOf(newest.changeSet),
        preview: newest.preview,
      },
    };
    return NextResponse.json(answer, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    logRouteFailure(error, "GET /api/decks/:id/change-sets");
    return jsonError(500, "Failed to read the change sets");
  }
}

/**
 * POST /api/decks/[id]/change-sets — 201 with the change set; 409 when the deck is not the one
 * reviewed; 422 when a card no longer fits and 424 when Scryfall gave no data to judge one, both
 * with the `items` concerned. Every refusal wrote nothing.
 */
export async function POST(
  request: Request,
  { params }: RouteParams<"id">
): Promise<NextResponse> {
  const { id: deckId } = await params;
  try {
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;
    const { userId } = ownership;

    const budget = await checkRateLimit("deck-change-set", userId);
    if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

    const body = await readJsonBodyWithin(request, MAX_CHANGE_SET_BYTES);
    if (!body.ok) return body.response;
    const parsed = applyChangeSetSchema.safeParse(body.value);
    if (!parsed.success) {
      return jsonError(400, "Invalid request body", {
        details: z.flattenError(parsed.error),
      });
    }
    const snapshotName = sanitizeDisplayName(
      parsed.data.snapshotName,
      MAX_SNAPSHOT_NAME_LENGTH
    );
    if (!snapshotName) return jsonError(400, "Invalid request body");

    return applyResponse(
      await applyOrder({ userId, deckId, snapshotName }, parsed.data)
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/decks/:id/change-sets");
    return jsonError(500, "Failed to apply the change set");
  }
}

function applyOrder(
  target: Pick<
    Parameters<typeof applyCompletion>[0],
    "userId" | "deckId" | "snapshotName"
  >,
  order: z.infer<typeof applyChangeSetSchema>
): Promise<ApplyResult<CompletionRefusal>> {
  const { expectedVersion, ruleVersion } = order;
  const reviewed = { ...target, expectedVersion, ruleVersion };
  switch (order.kind) {
    case "completion": {
      const { cards, basics } = order;
      return applyCompletion({ ...reviewed, order: { cards, basics } });
    }
    case "substitute": {
      const { cardId, scryfallId } = order;
      return applySubstitute({ ...reviewed, order: { cardId, scryfallId } });
    }
    default: {
      const unknown: never = order;
      return unknown;
    }
  }
}

function applyResponse(result: ApplyResult<CompletionRefusal>): NextResponse {
  switch (result.kind) {
    case "applied":
      return NextResponse.json(changeSetAnswerOf(result.changeSet), {
        status: 201,
      });
    case "stale":
      return staleDeckResponse();
    case "not-found":
      return jsonError(404, "Deck not found");
    case "refused":
      return jsonError(422, "A proposed card no longer fits this deck", {
        items: result.items,
      });
    case "noData":
      return jsonError(424, "The proposed cards could not be checked", {
        items: result.items,
      });
    default: {
      const unknown: never = result;
      return unknown;
    }
  }
}
