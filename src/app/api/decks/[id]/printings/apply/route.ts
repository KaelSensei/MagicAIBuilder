/**
 * Gives the checked rows of a deck the printing the player's rule chose (I-57 slice 9, requirements
 * 4.3 and 4.4): a saved version of the deck, every line and a record of them, or nothing. The same
 * request sent twice is applied once. `/api/decks/[id]/change-sets` takes it back.
 *
 * Deck building. The deck's owner only.
 *
 * @module api/decks/[id]/printings/apply
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { changeSetAnswerOf } from "@/lib/api/change-set-answers";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import { staleDeckResponse } from "@/lib/api/versioned-deck-write";
import { requireDeckOwner } from "@/lib/auth/helpers";
import type { ApplyResult } from "@/lib/deck/change-set/change-set-use-cases";
import { applyPrintingRule } from "@/lib/deck/change-set/printing-rule.server";
import { sanitizeDisplayName } from "@/lib/deck/display-name";
import type { PrintingRuleRefusal } from "@/lib/deck/printing-change-set";
import { MAX_SNAPSHOT_NAME_LENGTH } from "@/lib/deck/snapshot-use-cases";
import { checkRateLimit } from "@/lib/rate-limit";
import { applyPrintingRuleSchema } from "@/lib/validation/printing-review";

/** Scryfall is asked again for a printing the day's cache does not hold. */
export const maxDuration = 60;

/** Room for the 500 rows one write may change, two ids each. */
const MAX_BODY_BYTES = 64 * 1024;

/**
 * POST /api/decks/[id]/printings/apply — 201 with the change set; 409 when the deck is not the one
 * reviewed; 422 when the rule no longer gives a printing and 424 when Scryfall did not answer, both
 * with the cards concerned in `items`. Every refusal wrote nothing.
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

    const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
    if (!body.ok) return body.response;
    const parsed = applyPrintingRuleSchema.safeParse(body.value);
    if (!parsed.success) {
      return jsonError(400, "Invalid request body", {
        details: z.flattenError(parsed.error),
      });
    }
    const { expectedVersion, lines } = parsed.data;
    const snapshotName = sanitizeDisplayName(
      parsed.data.snapshotName,
      MAX_SNAPSHOT_NAME_LENGTH
    );
    if (!snapshotName) return jsonError(400, "Invalid request body");

    return applyResponse(
      await applyPrintingRule({
        userId,
        deckId,
        expectedVersion,
        snapshotName,
        lines,
      })
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/decks/:id/printings/apply");
    return jsonError(500, "Failed to apply the printing rule");
  }
}

function applyResponse(result: ApplyResult<PrintingRuleRefusal>): NextResponse {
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
      return jsonError(422, "The rule no longer gives a reviewed printing", {
        items: result.items,
      });
    case "noData":
      return jsonError(424, "The printings could not be checked", {
        items: result.items,
      });
    default: {
      const unknown: never = result;
      return unknown;
    }
  }
}
