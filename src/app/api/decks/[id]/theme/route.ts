/**
 * `PUT /api/decks/[id]/theme`: the owner stores the theme of a deck, or
 * removes it with `{ theme: null }` (I-102 slice 2).
 *
 * The write is versioned like a card write: it moves the deck's `version`, and
 * a body whose `expectedVersion` is behind answers 409 and stores nothing. The
 * success body is `{ theme, version }`. No route of its own reads the theme:
 * it comes with the owner's deck, `GET /api/decks/[id]`, and nowhere else
 * (requirement 7.1).
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  type RouteParams,
} from "@/lib/api/route-kit";
import { deckWriteResponse } from "@/lib/api/versioned-deck-write";
import { requireDeckOwner } from "@/lib/auth/helpers";
import { deckRepository } from "@/lib/deck/deck-repository";
import { themeWriteSchema } from "@/lib/validation/deck-theme";

/** Stores or removes the theme; see the module header. */
export async function PUT(request: Request, { params }: RouteParams<"id">) {
  try {
    const { id: deckId } = await params;
    const ownership = await requireDeckOwner(deckId);
    if (ownership.error) return ownership.error;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = themeWriteSchema.safeParse(body.value);
    if (!parsed.success) {
      return jsonError(400, "Invalid request body", {
        details: z.flattenError(parsed.error),
      });
    }

    const { theme, expectedVersion } = parsed.data;
    const result = await deckRepository.writeTheme(
      { deckId, expectedVersion },
      theme
    );
    return deckWriteResponse(result, ({ value, version }) =>
      NextResponse.json({ theme: value, version })
    );
  } catch (error) {
    logRouteFailure(error, "PUT /api/decks/:id/theme");
    return jsonError(500, "Failed to save the theme");
  }
}
