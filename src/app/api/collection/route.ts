/**
 * `/api/collection`: the signed-in player's collection cards. GET lists them,
 * newest first; POST adds copies of one printing, merging into the row that
 * already holds that printing and finish. The printing must be a Scryfall id:
 * a row keyed on anything else, such as a deck row id, would never match a
 * card, so POST refuses it with 400 before it reads the collection. A new
 * printing is refused with 400 once the collection holds `MAX_COLLECTION_ROWS`
 * rows; copies of a printing already held are still added.
 *
 * Signed-in users only (`requireAuth`); a user reads and writes only their own
 * rows. Single rows are edited and removed by `/api/collection/[id]`.
 *
 * @module api/collection
 */
import { NextResponse } from "next/server";
import type { CollectionCard } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/helpers";
import { logger } from "@/lib/logger";
import { readJsonBody } from "@/lib/api/json-body";
import { streamedJson } from "@/lib/api/json-stream";
import { CARD_CONDITIONS } from "@/lib/collection/types";
import {
  MAX_COLLECTION_ROWS,
  totalCollectionCopies,
} from "@/lib/collection/row-limits";
import {
  COLLECTION_FULL,
  COLLECTION_TOTAL_TOO_LARGE,
  collectionCardNameSchema,
  collectionImageUriSchema,
  collectionQuantitySchema,
} from "@/lib/validation/collection";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";

const addCardSchema = z.object({
  scryfallId: scryfallIdSchema,
  name: collectionCardNameSchema,
  quantity: collectionQuantitySchema.min(1).default(1),
  foil: z.boolean().default(false),
  condition: z.enum(CARD_CONDITIONS).nullable().optional(),
  acquiredAt: z.iso.datetime().nullable().optional(),
  price: z.number().positive().nullable().optional(),
  imageUri: collectionImageUriSchema.optional().default(""),
});

// GET /api/collection — list current user's collection cards
export async function GET() {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const cards = await prisma.collectionCard.findMany({
      where: { userId: result.session.user.id },
      orderBy: { createdAt: "desc" },
    });
    return streamedJson(cards);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/collection"
    );
    return NextResponse.json(
      { error: "Failed to fetch collection" },
      { status: 500 }
    );
  }
}

// POST /api/collection — add a card (upsert by scryfallId+foil+userId)
export async function POST(request: Request) {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const jsonBody = await readJsonBody(request);

    if (!jsonBody.ok) return jsonBody.response;

    const body = jsonBody.value;
    const parsed = addCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid input",
          details: parsed.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const saved = await saveCollectionCard(result.session.user.id, parsed.data);
    if (!saved.ok) {
      return NextResponse.json(
        { error: "Invalid input", details: [saved.reason] },
        { status: 400 }
      );
    }
    if (saved.created) return NextResponse.json(saved.card, { status: 201 });
    return NextResponse.json(saved.card);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "POST /api/collection"
    );
    return NextResponse.json(
      { error: "Failed to add card to collection" },
      { status: 500 }
    );
  }
}

type AddCardInput = z.infer<typeof addCardSchema>;

/** What `saveCollectionCard` did: the stored row, or why nothing was written. */
type SaveOutcome =
  | {
      readonly ok: true;
      readonly card: CollectionCard;
      readonly created: boolean;
    }
  | { readonly ok: false; readonly reason: string };

/**
 * Inserts a collection row, or increments quantity when that printing already exists.
 *
 * The create path handles a unique-constraint race: two requests can both miss
 * `findUnique` and both insert. The loser increments the row the winner wrote
 * instead of failing the request.
 *
 * @param userId - owner of the collection
 * @param input - validated card payload
 * @returns the stored row and whether this call created it; or, with nothing
 *   written, the reason it was refused: the row cannot hold that many more
 *   copies, or the collection is full and the printing is new to it
 */
async function saveCollectionCard(
  userId: string,
  input: AddCardInput
): Promise<SaveOutcome> {
  const {
    scryfallId,
    name,
    quantity,
    foil,
    condition,
    acquiredAt,
    price,
    imageUri,
  } = input;
  const where = { scryfallId_foil_userId: { scryfallId, foil, userId } };
  const existing = await prisma.collectionCard.findUnique({ where });

  if (existing) {
    const total = totalCollectionCopies(existing.quantity, quantity);
    if (total === null)
      return { ok: false, reason: COLLECTION_TOTAL_TOO_LARGE };

    const card = await prisma.collectionCard.update({
      where: { id: existing.id },
      data: { quantity: total },
    });
    return { ok: true, card, created: false };
  }

  const rows = await prisma.collectionCard.count({ where: { userId } });
  if (rows >= MAX_COLLECTION_ROWS)
    return { ok: false, reason: COLLECTION_FULL };

  try {
    const card = await prisma.collectionCard.create({
      data: {
        scryfallId,
        name,
        quantity,
        foil,
        condition: condition ?? null,
        acquiredAt: acquiredAt ? new Date(acquiredAt) : null,
        price: price ?? null,
        imageUri,
        userId,
      },
    });
    return { ok: true, card, created: true };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const card = await prisma.collectionCard.update({
      where,
      data: { quantity: { increment: quantity } },
    });
    return { ok: true, card, created: false };
  }
}
