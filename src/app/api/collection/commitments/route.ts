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
  commitmentIndex,
  type CommitmentCollectionRow,
  type CommitmentDeckRow,
} from "@/lib/collection/commitment-index";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";

/** The rows the index is built from. */
export interface CommitmentSourceRows {
  readonly decks: readonly CommitmentDeckRow[];
  readonly collection: readonly CommitmentCollectionRow[];
}

/**
 * Answer the commitment index for an authenticated player.
 *
 * @param auth - the result of `requireAuth`
 * @param loadRows - the player's deck rows and collection rows
 * @returns the index, 401 when signed out, or 500 when a quantity is not a copy count
 */
/** Signed in with an id, or the response that already refused the caller. */
type CommitmentAuth =
  | { readonly session: { readonly user: { readonly id: string } }; readonly error?: undefined }
  | { readonly error: NextResponse; readonly session?: undefined };

export async function commitmentsResponse(
  auth: CommitmentAuth,
  loadRows: (userId: string) => Promise<CommitmentSourceRows>
): Promise<NextResponse> {
  if (auth.error) return auth.error;
  const rows = await loadRows(auth.session.user.id);
  const index = commitmentIndex(rows.decks, rows.collection);
  if (index.kind === "rejected") {
    return NextResponse.json({ error: "commitments-unavailable" }, { status: 500 });
  }
  return NextResponse.json({ printings: index.printings });
}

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
