import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { readOptionalJsonBody } from "@/lib/api/json-body";
import {
  PUBLIC_DECK,
  publicNameOf,
} from "@/lib/community/moderation/public-content";
import { prisma } from "@/lib/db/prisma";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import { requireAuth } from "@/lib/auth/helpers";
import {
  buildForkData,
  forkInPrintings,
  type ForkSourceDeck,
} from "@/lib/deck/fork";
import { namesToReview } from "@/lib/deck/printing-review";
import { FORK_SOURCE_SELECT } from "@/lib/deck/public-deck-select";
import { logger } from "@/lib/logger";
import { jsonError, type RouteParams } from "@/lib/api/route-kit";
import { copyUnderRule, ruleForCopy } from "@/lib/api/rule-for-copy";
import { forkDeckSchema } from "@/lib/validation/copied-printings";

/** Under the player's rule: up to three rounds of eight searches, 500 ms apart. */
export const maxDuration = 60;

type SourceDeck = Prisma.DeckGetPayload<{ select: typeof FORK_SOURCE_SELECT }>;

/** The source deck as a fork reads it, credited to the name its owner shows. */
function forkSourceOf(source: SourceDeck): ForkSourceDeck {
  const author = source.user && publicNameOf(source.user);
  return {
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
  };
}

/**
 * POST /api/decks/[id]/fork — create a private attributed copy of a public deck.
 *
 * The source is read through {@link FORK_SOURCE_SELECT}, so the owner's
 * private columns are never loaded, copied or returned.
 *
 * The copy keeps the source's printings, or takes those of the player's saved rule with
 * `{ printings: "rule" }` (I-57 requirement 3.3): the answer then says how they were chosen, in
 * `printings`. A printing Scryfall did not give is a 424, and nothing is written.
 */
export async function POST(request: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  if (!id || id.length > 50) {
    return NextResponse.json({ error: "Invalid deck id" }, { status: 400 });
  }

  const authentication = await requireAuth();
  if (authentication.error) return authentication.error;
  const userId = authentication.session.user.id;

  const body = await readOptionalJsonBody(request);
  if (!body.ok) return body.response;
  const options = forkDeckSchema.safeParse(body.value ?? {});
  if (!options.success) return jsonError(400, "Invalid request body");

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

    const forkData = buildForkData(forkSourceOf(source), userId);

    const rule = await ruleForCopy(
      // The copy is a new deck: the source's own rule is its owner's affair, and stays unread.
      { userId, deckId: null },
      options.data.printings,
      namesToReview(forkData.cards)
    );
    if (!rule.ok) return rule.response;
    const copy = copyUnderRule(rule, forkData.cards);
    if (!copy.ok) return copy.response;
    const { ruled } = copy;
    const { cards, ...deckData } = ruled
      ? forkInPrintings(forkData, ruled)
      : forkData;

    const fork = await prisma.deck.create({
      data: {
        ...deckData,
        cards: { create: cards.map((card) => ({ ...card })) },
      },
      include: { cards: true },
    });

    return NextResponse.json(
      ruled ? { ...fork, printings: ruled.printings } : fork,
      { status: 201 }
    );
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "POST /api/decks/:id/fork",
      { id }
    );
    return NextResponse.json({ error: "Failed to fork deck" }, { status: 500 });
  }
}
