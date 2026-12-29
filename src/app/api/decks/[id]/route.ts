/**
 * GET, PATCH and DELETE of one deck the signed-in user owns. PATCH writes the
 * deck's metadata only: the command zone (commander, partner, companion,
 * pairing) changes through `PATCH /api/decks/[id]/command-zone`, which writes
 * its fields and card rows in one versioned transaction, so a body that
 * carries a command field is refused with 400.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  commandZoneFieldsIn,
  commandZoneFieldsRefusal,
  patchDeckSchema,
  PatchDeckInput,
} from "@/lib/validation/deck";
import { requireAuth } from "@/lib/auth/helpers";
import { syncDeckSearchRows } from "@/lib/community/deck-search/prisma-public-deck-search-store";
import { logger } from "@/lib/logger";
import { readJsonBody } from "@/lib/api/json-body";
import type { RouteParams } from "@/lib/api/route-kit";
import { withCurrentCommanderStatus } from "@/modules/format-rules";

// GET /api/decks/[id] — get a single deck (must own it)
export async function GET(_req: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    // Cards in the order they were added: card ids are cuids, which begin with
    // their creation time. Without an order Postgres answers storage order,
    // which moves after updates and deletes, and the builder's exports list
    // cards in the order this route returns them.
    const deck = await prisma.deck.findUnique({
      where: { id },
      include: { cards: { orderBy: { id: "asc" } } },
    });

    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    if (deck.userId !== result.session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json(withCurrentCommanderStatus(deck));
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "GET /api/decks/:id", { id: String(id).slice(0, 50) });
    return NextResponse.json(
      { error: "Failed to fetch deck" },
      { status: 500 }
    );
  }
}

function buildDeckPatchData(fields: PatchDeckInput) {
  const data: Record<string, unknown> = {};
  const keys = [
    "name", "format", "targetBracket", "manualBracket", "budget",
    "isAIGenerated", "description", "tags", "isPublic", "seekingFeedback",
    "feedbackQuestion",
  ] as const;
  for (const key of keys) {
    if (fields[key] !== undefined) data[key] = fields[key];
  }
  return data;
}

// PATCH /api/decks/[id] — update deck metadata (must own it)
export async function PATCH(request: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const jsonBody = await readJsonBody(request);

    if (!jsonBody.ok) return jsonBody.response;

    const raw = jsonBody.value;
    const commandZoneFields = commandZoneFieldsIn(raw);
    if (commandZoneFields.length > 0) {
      return NextResponse.json(
        { error: commandZoneFieldsRefusal(commandZoneFields) },
        { status: 400 }
      );
    }
    const parsed = patchDeckSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: z.flattenError(parsed.error) },
        { status: 400 }
      );
    }

    const existing = await prisma.deck.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    if (existing.userId !== result.session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const deck = await tx.deck.update({
        where: { id },
        data: buildDeckPatchData(parsed.data),
        include: { cards: true },
      });
      await syncDeckSearchRows(tx, [id]);
      return deck;
    });

    return NextResponse.json(updated);
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "PATCH /api/decks/:id", { id: String(id).slice(0, 50) });
    return NextResponse.json(
      { error: "Failed to update deck" },
      { status: 500 }
    );
  }
}

// DELETE /api/decks/[id] — delete a deck and all its cards (must own it)
export async function DELETE(_req: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const existing = await prisma.deck.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    if (existing.userId !== result.session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.deck.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "DELETE /api/decks/:id", { id: String(id).slice(0, 50) });
    return NextResponse.json(
      { error: "Failed to delete deck" },
      { status: 500 }
    );
  }
}
