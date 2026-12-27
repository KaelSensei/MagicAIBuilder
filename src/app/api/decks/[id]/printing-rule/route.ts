/**
 * The printing rule of one deck, in place of its owner's (I-57 slice 10, requirements 5.1 and 5.3).
 *
 * Deck building. The deck's owner only: another player's deck answers as a missing one. It keeps the
 * rule and changes no card; cards added to the deck follow it through `api/printings/resolve` and the
 * routes that add cards on the server.
 *
 * @module api/decks/[id]/printing-rule
 */
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  type RouteParams,
} from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import type { DeckPrintingRules } from "@/lib/printing/deck-printing-rule";
import {
  isDeckOf,
  readDeckPrintingRule,
  removeDeckPrintingRule,
  saveDeckPrintingRule,
  type OwnedDeckId,
} from "@/lib/printing/deck-printing-rule-store";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { printingRuleSchema } from "@/lib/printing/printing-preference-schema";
import { readPrintingRule } from "@/lib/printing/printing-preference-store";

type Context = RouteParams<"id">;

/** Runs `answer` for the owner of the deck in the path; anybody else gets a 401 or a 404. */
async function forOwner(
  verb: string,
  { params }: Context,
  answer: (own: OwnedDeckId) => Promise<NextResponse>
): Promise<NextResponse> {
  const { id: deckId } = await params;
  try {
    const result = await requireAuth();
    if (result.error) return result.error;
    const own = { userId: result.session.user.id, deckId };
    return (await isDeckOf(own))
      ? await answer(own)
      : jsonError(404, "Deck not found");
  } catch (error) {
    logRouteFailure(error, `${verb} /api/decks/:id/printing-rule`);
    return jsonError(500, "The deck's printing rule was not read or saved");
  }
}

const NOTHING_TO_SAY = { status: 204 } as const;

/** GET /api/decks/[id]/printing-rule — `DeckPrintingRules`. Writes nothing. */
export async function GET(_request: Request, context: Context) {
  return forOwner("GET", context, async (own) => {
    const [deck, account] = await Promise.all([
      readDeckPrintingRule(own),
      readPrintingRule(own.userId),
    ]);
    const rules: DeckPrintingRules = {
      deck: deck && preferenceOf(deck),
      account: account && preferenceOf(account),
    };
    return NextResponse.json(rules);
  });
}

/** PUT /api/decks/[id]/printing-rule — saves a whole rule for this deck. */
export async function PUT(request: Request, context: Context) {
  return forOwner("PUT", context, async ({ deckId }) => {
    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = printingRuleSchema.safeParse(body.value);
    if (!parsed.success) return jsonError(400, "Invalid printing rule");
    await saveDeckPrintingRule(deckId, parsed.data);
    return new NextResponse(null, NOTHING_TO_SAY);
  });
}

/** DELETE /api/decks/[id]/printing-rule — the deck follows its owner's rule again. */
export async function DELETE(_request: Request, context: Context) {
  return forOwner("DELETE", context, async (own) => {
    await removeDeckPrintingRule(own);
    return new NextResponse(null, NOTHING_TO_SAY);
  });
}
