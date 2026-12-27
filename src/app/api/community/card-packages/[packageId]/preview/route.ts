/**
 * Card package preview API
 * POST /api/community/card-packages/:packageId/preview — which package cards a deck can take, and why the others are blocked
 *
 * `hasPrintingRule` tells the page whether to offer the printing rule in force: the deck's own,
 * or the player's (I-57 slices 8 and 10).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { requireAuth } from "@/lib/auth/helpers";
import { packagePreviewContextOf, previewCardPackage } from "@/lib/community/card-package-preview";
import { PUBLIC_PACKAGE } from "@/lib/community/moderation/public-content";
import { verifyPackageCards } from "@/lib/community/verified-package-cards";
import { prisma } from "@/lib/db/prisma";
import { ALL_FORMATS } from "@/lib/deck/formats";
import { logger } from "@/lib/logger";
import { readOwnPrintings } from "@/lib/printing/printings-for-player";

const PreviewRequestSchema = z.object({ deckId: z.string().min(1).max(50) });
const DeckFormatSchema = z.enum(ALL_FORMATS);

interface RouteContext {
  readonly params: Promise<{ readonly packageId: string }>;
}

/** Preview package legality against an owned deck without mutating either resource. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const authentication = await requireAuth();
    if (authentication.error) return authentication.error;

    const jsonBody = await readJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const body = PreviewRequestSchema.safeParse(jsonBody.value);
    if (!body.success) {
      return NextResponse.json({ error: "Invalid preview request" }, { status: 400 });
    }

    const { packageId } = await context.params;
    if (!packageId || packageId.length > 50) {
      return NextResponse.json({ error: "Invalid package id" }, { status: 400 });
    }

    const userId = authentication.session.user.id;
    const deck = await prisma.deck.findFirst({
      where: { id: body.data.deckId, userId },
      select: {
        format: true,
        cards: {
          select: {
            name: true,
            quantity: true,
            isCommander: true,
            isPartner: true,
            typeLine: true,
            colorIdentity: true,
            zone: true,
            category: true,
          },
        },
      },
    });
    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    const format = DeckFormatSchema.safeParse(deck.format);
    if (!format.success) {
      return NextResponse.json({ error: "Unsupported deck format" }, { status: 422 });
    }

    const cardPackage = await prisma.cardPackage.findFirst({
      where: { id: packageId, OR: [PUBLIC_PACKAGE, { authorId: userId }] },
      select: {
        cards: {
          select: {
            scryfallId: true,
            name: true,
            quantity: true,
            colorIdentity: true,
            isBanned: true,
            isBasicLand: true,
          },
        },
      },
    });
    if (!cardPackage) {
      return NextResponse.json({ error: "Card package not found" }, { status: 404 });
    }

    const [cards, { rule }] = await Promise.all([
      verifyPackageCards(cardPackage.cards, format.data),
      readOwnPrintings({ userId, deckId: body.data.deckId }),
    ]);
    return NextResponse.json({
      ...previewCardPackage(cards, packagePreviewContextOf(format.data, deck.cards)),
      hasPrintingRule: rule !== null,
    });
  } catch (error) {
    logger.error("Unexpected error", "POST /api/community/card-packages/:packageId/preview", error);
    return NextResponse.json({ error: "Failed to preview card package" }, { status: 500 });
  }
}
