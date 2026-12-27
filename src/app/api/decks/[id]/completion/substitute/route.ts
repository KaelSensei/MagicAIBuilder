/**
 * `POST /api/decks/[id]/completion/substitute`: up to three owned cards that do the same job as one
 * card of a Commander deck, each with its reason (I-76 slice 10).
 *
 * Deck building. The deck's owner only; it writes nothing about the deck, and is a POST for its body
 * alone. It has a budget of its own, so looking at a few cards never spends the completion's.
 *
 * @module api/decks/[id]/completion/substitute
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  retryAfterHeaders,
  type RouteParams,
} from "@/lib/api/route-kit";
import { requireDeckOwner } from "@/lib/auth/helpers";
import {
  readSubstitutes,
  type SubstituteRead,
} from "@/lib/deck/substitute-read";
import { checkRateLimit } from "@/lib/rate-limit";
import { substituteQuestionSchema } from "@/lib/validation/change-set";

/** One row id fits many times over. */
const MAX_BODY_BYTES = 1024;

/** 200 with the answer; 404 when the card is not in the main deck; 422 when the deck cannot have a proposal; 503 when Scryfall asks to wait. */
export async function POST(
  request: Request,
  { params }: RouteParams<"id">
): Promise<NextResponse> {
  const { id: deckId } = await params;
  try {
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;
    const { userId } = ownership;

    const budget = await checkRateLimit("deck-substitute", userId);
    if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

    const body = await readJsonBodyWithin(request, MAX_BODY_BYTES);
    if (!body.ok) return body.response;
    const parsed = substituteQuestionSchema.safeParse(body.value);
    if (!parsed.success) {
      return jsonError(400, "Invalid request body", {
        details: z.flattenError(parsed.error),
      });
    }
    return responseOf(
      await readSubstitutes({ userId, deckId, cardId: parsed.data.cardId })
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/decks/:id/completion/substitute");
    return jsonError(500, "Failed to propose substitutes");
  }
}

function responseOf(read: SubstituteRead): NextResponse {
  switch (read.kind) {
    case "answered":
      return NextResponse.json(read.answer, {
        headers: { "Cache-Control": "private, no-store" },
      });
    case "notFound":
      return jsonError(404, "Deck not found");
    case "noSuchCard":
      return jsonError(404, "Card not found in the main deck");
    case "notCommander":
      return jsonError(
        422,
        "Only a deck in the Commander format has substitutes"
      );
    case "noCommander":
      return jsonError(422, "Choose a commander first");
    case "blocked":
      return NextResponse.json(
        { error: "Scryfall asked to wait" },
        { status: 503, headers: retryAfterHeaders(read) }
      );
    default: {
      const unknown: never = read;
      return unknown;
    }
  }
}
