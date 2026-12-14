/**
 * `GET /api/decks/rules-changes`: how many of the signed-in player's Commander decks the newest
 * rules announcement touched, and its day, for the notice of the deck list (I-48 slice 5).
 *
 * Rules reference context. Session only (`requireAuth`): the caller's own decks are read. It names
 * no deck; `/rules/changes` lists them with the reason.
 *
 * @module api/decks/rules-changes
 */
import { NextResponse } from "next/server";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { findCommanderCardsHeld } from "@/lib/deck/commander-cards-held";
import type { RulesChangesAnswer } from "@/lib/deck/rules-changes-answer";
import {
  COMMANDER_ANNOUNCEMENTS,
  currentCommanderRules,
} from "@/modules/format-rules";
import { cardNamesToReview, decksToNotify } from "@/modules/rules-reference";

/** GET /api/decks/rules-changes — the newest announcement's day and the decks it touched. */
export async function GET(): Promise<NextResponse> {
  const result = await requireAuth();
  if (result.error) return result.error;

  const history = {
    rules: currentCommanderRules(),
    announcements: COMMANDER_ANNOUNCEMENTS,
  };
  try {
    const held = await findCommanderCardsHeld(
      result.session.user.id,
      cardNamesToReview(history)
    );
    const answer: RulesChangesAnswer = {
      announcedOn: history.rules.announcedOn,
      deckCount: decksToNotify(held, history).length,
    };
    return NextResponse.json(answer, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    logRouteFailure(error, "GET /api/decks/rules-changes");
    return jsonError(500, "Failed to check the decks");
  }
}
