/**
 * Pins one printing for the signed-in player, or removes that pin (I-57 slice 11, requirements 5.2
 * and 5.3).
 *
 * Deck building. The address names the printing and nothing else is taken from the page: the card it
 * belongs to is read from Scryfall, through the shared cache. Neither verb changes a deck.
 *
 * @module api/user/printing-pins/[scryfallId]
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
  type RouteParams,
} from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { printingColumns } from "@/lib/deck/store-card-faces";
import { readPinnedCards } from "@/lib/printing/pinned-cards";
import { MAX_PRINTING_PINS } from "@/lib/printing/printing-pin";
import { removePin, savePin } from "@/lib/printing/printing-pin-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { oracleIdOf, wholeNameOf } from "@/lib/scryfall/reversible";
import { SCRYFALL_ID_PATTERN } from "@/lib/scryfall/scryfall-id";

/** Scryfall writes its ids in lower case, and the shared cache keys them so. */
const printingId = z.string().regex(SCRYFALL_ID_PATTERN).toLowerCase();

type Params = RouteParams<"scryfallId">;

/** The player and the printing of a request, or the answer that refuses it. */
async function readRequest({ params }: Params) {
  const result = await requireAuth();
  if (result.error) return { ok: false, response: result.error } as const;

  const { id: userId } = result.session.user;
  const budget = await checkRateLimit("printing-pin", userId);
  if (!budget.allowed) {
    const response = rateLimitResponse(budget, "Too many requests");
    return { ok: false, response } as const;
  }
  const parsed = printingId.safeParse((await params).scryfallId);
  return parsed.success
    ? ({ ok: true, userId, scryfallId: parsed.data } as const)
    : ({ ok: false, response: jsonError(400, "Invalid printing id") } as const);
}

/**
 * PUT /api/user/printing-pins/[scryfallId] — pins the printing, in place of the card's former pin.
 *
 * Answers what adding the card now gives, as the columns of a deck row. 404 for a printing with no
 * paper copy on Scryfall, 409 past `MAX_PRINTING_PINS`, 424 when Scryfall did not answer.
 */
export async function PUT(_request: Request, context: Params) {
  const asked = await readRequest(context);
  if (!asked.ok) return asked.response;
  const { userId, scryfallId } = asked;

  try {
    const read = (await readPinnedCards([scryfallId]))(scryfallId);
    if (read.state === "unknown") {
      return jsonError(424, "The printing could not be looked up");
    }
    const oracleId =
      read.state === "served" ? oracleIdOf(read.card) : undefined;
    if (read.state === "gone" || oracleId === undefined) {
      return jsonError(404, "No such paper printing");
    }
    const { card } = read;
    const outcome = await savePin(userId, {
      oracleId,
      cardName: wholeNameOf(card.name),
      scryfallId,
      setCode: card.set ?? "",
      collectorNumber: card.collector_number ?? "",
    });
    return outcome === "full"
      ? jsonError(409, `An account holds ${MAX_PRINTING_PINS} pins at most`)
      : NextResponse.json({ columns: printingColumns(card, "pin") });
  } catch (error) {
    logRouteFailure(error, "PUT /api/user/printing-pins/:scryfallId");
    return jsonError(500, "Failed to pin the printing");
  }
}

/** DELETE /api/user/printing-pins/[scryfallId] — removes the pin. 204 also when there was none. */
export async function DELETE(_request: Request, context: Params) {
  const asked = await readRequest(context);
  if (!asked.ok) return asked.response;

  try {
    await removePin(asked.userId, asked.scryfallId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logRouteFailure(error, "DELETE /api/user/printing-pins/:scryfallId");
    return jsonError(500, "Failed to remove the pin");
  }
}
