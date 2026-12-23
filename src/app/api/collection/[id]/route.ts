import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/helpers";
import { logger } from "@/lib/logger";
import { readJsonBody } from "@/lib/api/json-body";
import { CARD_CONDITIONS } from "@/lib/collection/types";
import { totalCollectionCopies } from "@/lib/collection/row-limits";
import {
  COLLECTION_TOTAL_TOO_LARGE,
  collectionCardNameSchema,
  collectionImageUriSchema,
  collectionQuantitySchema,
} from "@/lib/validation/collection";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";

/**
 * Body of PATCH: each key is optional. `scryfallId` moves the row to another
 * printing, so it must be a Scryfall id; a row keyed on anything else would
 * never match a card.
 */
const patchSchema = z.object({
  quantity: collectionQuantitySchema.optional(),
  condition: z.enum(CARD_CONDITIONS).nullable().optional(),
  foil: z.boolean().optional(),
  price: z.number().positive().nullable().optional(),
  acquiredAt: z.iso.datetime().nullable().optional(),
  scryfallId: scryfallIdSchema.optional(),
  name: collectionCardNameSchema.optional(),
  imageUri: collectionImageUriSchema.optional(),
});

/** Build a Prisma update data object from validated patch fields */
function buildUpdateData(data: z.infer<typeof patchSchema>): Record<string, unknown> {
  const update: Record<string, unknown> = {};
  if (data.quantity !== undefined) update.quantity = data.quantity;
  if (data.condition !== undefined) update.condition = data.condition;
  if (data.foil !== undefined) update.foil = data.foil;
  if (data.price !== undefined) update.price = data.price;
  if (data.scryfallId !== undefined) update.scryfallId = data.scryfallId;
  if (data.name !== undefined) update.name = data.name;
  if (data.imageUri !== undefined) update.imageUri = data.imageUri;
  if (data.acquiredAt !== undefined) {
    update.acquiredAt = data.acquiredAt ? new Date(data.acquiredAt) : null;
  }
  return update;
}

/**
 * Handle printing swap — may merge into an existing row.
 *
 * When the user already owns the target printing (same foil), the edited row
 * is folded into that row: its quantity is added there and the edited row is
 * deleted, in one transaction.
 *
 * @returns The `{ merged: true }` response, a 400 with both rows untouched when
 *   one row cannot hold the copies of both, or null when there is nothing to
 *   merge and the caller updates the row in place.
 */
async function handlePrintingSwap(
  id: string,
  card: { scryfallId: string; foil: boolean; quantity: number },
  data: z.infer<typeof patchSchema>,
  userId: string
): Promise<Response | null> {
  if (!data.scryfallId || data.scryfallId === card.scryfallId) return null;

  const existing = await prisma.collectionCard.findUnique({
    where: {
      scryfallId_foil_userId: {
        scryfallId: data.scryfallId,
        foil: data.foil ?? card.foil,
        userId,
      },
    },
  });

  if (!existing) return null;

  const total = totalCollectionCopies(existing.quantity, data.quantity ?? card.quantity);
  if (total === null) {
    return NextResponse.json(
      { error: "Invalid input", details: [COLLECTION_TOTAL_TOO_LARGE] },
      { status: 400 }
    );
  }

  // The target row takes the copies and the source row goes, together: stored
  // apart, a failed delete would count the moved copies twice (B2-08).
  const merged = await prisma.$transaction(async (tx) => {
    const target = await tx.collectionCard.update({
      where: { id: existing.id },
      data: {
        quantity: total,
        ...buildUpdateData({
          ...data,
          quantity: undefined,
          scryfallId: undefined,
        }),
      },
    });
    await tx.collectionCard.delete({ where: { id } });
    return target;
  });
  return NextResponse.json({ merged: true, mergedFromId: id, card: merged });
}

// PATCH /api/collection/[id] — update quantity/condition/etc
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const { id } = await params;

    const card = await prisma.collectionCard.findUnique({ where: { id } });
    if (!card) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }
    if (card.userId !== result.session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const jsonBody = await readJsonBody(request);

    if (!jsonBody.ok) return jsonBody.response;

    const body = jsonBody.value;
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.quantity === 0) {
      await prisma.collectionCard.delete({ where: { id } });
      return NextResponse.json({ deleted: true });
    }

    const mergeResult = await handlePrintingSwap(id, card, data, result.session.user.id);
    if (mergeResult) return mergeResult;

    const updated = await prisma.collectionCard.update({
      where: { id },
      data: buildUpdateData(data),
    });
    return NextResponse.json({ merged: false, card: updated });
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "PATCH /api/collection/:id");
    return NextResponse.json({ error: "Failed to update collection card" }, { status: 500 });
  }
}

// DELETE /api/collection/[id] — remove a card from collection
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const { id } = await params;

    // Verify ownership
    const card = await prisma.collectionCard.findUnique({ where: { id } });
    if (!card) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }
    if (card.userId !== result.session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.collectionCard.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "DELETE /api/collection/:id");
    return NextResponse.json({ error: "Failed to delete collection card" }, { status: 500 });
  }
}
