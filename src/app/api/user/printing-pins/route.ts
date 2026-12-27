/**
 * The signed-in player's pinned printings, for Settings → Printings (I-57 slice 11, requirement 5.2).
 *
 * Deck building. Scryfall describes them all in four requests at most, once a day. A pin it no
 * longer serves, or gave no answer for, is listed all the same: the player can still remove it.
 *
 * @module api/user/printing-pins
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { listPins } from "@/lib/printing/list-pins";
import type { PrintingPinsAnswer } from "@/lib/printing/printing-pin";
import { checkRateLimit } from "@/lib/rate-limit";

/** Four requests to Scryfall, 500 ms apart, when it is slow to answer each. */
export const maxDuration = 60;

/** GET /api/user/printing-pins — `PrintingPinsAnswer`, by card name. */
export async function GET() {
  const result = await requireAuth();
  if (result.error) return result.error;

  const { id } = result.session.user;
  const budget = await checkRateLimit("printing-pin", id);
  if (!budget.allowed) return rateLimitResponse(budget, "Too many requests");

  try {
    const answer: PrintingPinsAnswer = { pins: await listPins(id) };
    return NextResponse.json(answer);
  } catch (error) {
    logRouteFailure(error, "GET /api/user/printing-pins");
    return jsonError(500, "Failed to read the pinned printings");
  }
}
