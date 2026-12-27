import { NextResponse } from "next/server";
import {
  PUBLIC_DECK,
  publicNameOf,
} from "@/lib/community/moderation/public-content";
import { prisma } from "@/lib/db/prisma";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import { requireAuth } from "@/lib/auth/helpers";
import { buildForkData } from "@/lib/deck/fork";
import { FORK_SOURCE_SELECT } from "@/lib/deck/public-deck-select";
import { logger } from "@/lib/logger";
import type { RouteParams } from "@/lib/api/route-kit";

/**
 * POST /api/decks/[id]/fork — create a private attributed copy of a public deck.
 *
 * The source is read through {@link FORK_SOURCE_SELECT}, so the owner's
 * private columns are never loaded, copied or returned.
 */
export async function POST(_req: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  if (!id || id.length > 50) {
    return NextResponse.json({ error: "Invalid deck id" }, { status: 400 });
  }

  const authentication = await requireAuth();
  if (authentication.error) return authentication.error;

  try {
    const source = await prisma.deck.findUnique({
      where: { id, ...PUBLIC_DECK },
      select: FORK_SOURCE_SELECT,
    });

    if (!source) {
      return NextResponse.json(
        { error: "Public deck not found" },
        { status: 404 }
      );
    }

    const author = source.user && publicNameOf(source.user);
    const forkData = buildForkData(
      {
        id: source.id,
        name: source.name,
        description: source.description,
        format: source.format,
        targetBracket: source.targetBracket,
        commanderId: source.commanderId,
        commanderName: source.commanderName,
        partnerId: source.partnerId,
        companionId: source.companionId,
        pairingType: source.pairingType,
        userId: source.user?.id ?? null,
        userName: author?.name ?? author?.username ?? null,
        cards: withCurrentCommanderStatus(source).cards.map((card) => ({
          ...card,
          zone:
            card.zone === "sideboard" || card.zone === "maybeboard"
              ? card.zone
              : "main",
        })),
      },
      authentication.session.user.id
    );
    const { cards, ...deckData } = forkData;

    const fork = await prisma.deck.create({
      data: {
        ...deckData,
        cards: { create: cards.map((card) => ({ ...card })) },
      },
      include: { cards: true },
    });

    return NextResponse.json(fork, { status: 201 });
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "POST /api/decks/:id/fork",
      { id }
    );
    return NextResponse.json({ error: "Failed to fork deck" }, { status: 500 });
  }
}
