/**
 * `GET /api/collection/commitments` — the signed-in player's commitment index
 * (I-16 slice 6). Deck rows and search read it to say how many copies are
 * free and how many are in other decks.
 *
 * @module api/collection/commitments
 */
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/helpers";
import {
  commitmentsResponse,
  type CommitmentSourceRows,
} from "@/lib/collection/commitments-response";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";

/** The signed-in player's commitment index. */
export async function GET(): Promise<NextResponse> {
  try {
    return await commitmentsResponse(await requireAuth(), loadOwnerRows);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/collection/commitments"
    );
    return NextResponse.json({ error: "commitments-unavailable" }, { status: 500 });
  }
}

/** @returns the owner's deck rows and collection rows. */
async function loadOwnerRows(userId: string): Promise<CommitmentSourceRows> {
  const [cards, collection] = await Promise.all([
    prisma.deckCard.findMany({
      where: { deck: { userId } },
      select: {
        deckId: true,
        quantity: true,
        zone: true,
        isCommander: true,
        isPartner: true,
        category: true,
        scryfallId: true,
        deck: { select: { name: true } },
      },
    }),
    prisma.collectionCard.findMany({
      where: { userId },
      select: { scryfallId: true, quantity: true },
    }),
  ]);
  return {
    decks: cards.map((card) => ({
      deckId: card.deckId,
      deckName: card.deck.name,
      scryfallId: card.scryfallId,
      quantity: card.quantity,
      zone: card.zone,
      isCommander: card.isCommander,
      isPartner: card.isPartner,
      category: card.category,
    })),
    collection,
  };
}
