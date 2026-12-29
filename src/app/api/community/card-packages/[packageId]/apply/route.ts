/**
 * Card package apply API
 * POST /api/community/card-packages/:packageId/apply — adds the accepted, still-legal package cards to a deck
 *
 * When it adds at least one card, the rows and the deck's next version
 * (`deckVersionStep`) commit in one transaction, so another tab that read the
 * deck before the apply is refused (409) on its next card write. The step is
 * unconditional: the apply is a whole-deck action that takes no version from
 * the client, and the server reads the deck itself. An apply that adds no
 * card writes nothing and leaves the version alone.
 *
 * The cards take the printings of the deck's own rule or the player's saved one, because the
 * package's are its author's choice, or keep the package's with `printings: "source"` (I-57
 * requirement 3.3). Under a rule the answer says how they were chosen, in `printings`; a printing
 * Scryfall did not give is a 424, and nothing is written. A player who saved no rule gets the
 * package's printings (D-46).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { copyUnderRule, ruleForCopy } from "@/lib/api/rule-for-copy";
import { requireAuth } from "@/lib/auth/helpers";
import { PACKAGE_ZONE, packagePreviewContextOf, previewCardPackage } from "@/lib/community/card-package-preview";
import { syncDeckSearchRows } from "@/lib/community/deck-search/prisma-public-deck-search-store";
import { PUBLIC_PACKAGE } from "@/lib/community/moderation/public-content";
import { verifyPackageCards, type VerifiedPackageCard } from "@/lib/community/verified-package-cards";
import { prisma } from "@/lib/db/prisma";
import { deckVersionStep } from "@/lib/deck/deck-repository";
import { ALL_FORMATS } from "@/lib/deck/formats";
import { addCardPayload } from "@/lib/deck/store-factories";
import { logger } from "@/lib/logger";
import { copiedPrintingsChoiceSchema } from "@/lib/validation/copied-printings";

/** Under the player's rule: eight searches, 500 ms apart, when Scryfall is slow to answer each. */
export const maxDuration = 60;

const ApplyRequestSchema = z.object({
  deckId: z.string().min(1).max(50),
  acceptedScryfallIds: z.array(z.string().min(1).max(100)).min(1).max(100),
  printings: copiedPrintingsChoiceSchema.default("rule"),
});
const DeckFormatSchema = z.enum(ALL_FORMATS);

interface RouteContext {
  readonly params: Promise<{ readonly packageId: string }>;
}

/** The rows of the player's own deck, or null when it is not there. */
async function readDeckCards(ownDeck: { readonly id: string; readonly userId: string }) {
  const deck = await prisma.deck.findFirst({
    where: ownDeck,
    select: {
      cards: { select: {
        name: true, quantity: true, isCommander: true, isPartner: true,
        typeLine: true, colorIdentity: true, zone: true, category: true,
        scryfallId: true, printingSource: true,
      } },
    },
  });
  return deck?.cards ?? null;
}

/** The deck row of a package card, in the package's printing. */
function rowOf({ scryfallId, deckCard }: Pick<VerifiedPackageCard, "scryfallId" | "deckCard">) {
  return {
    ...deckCard,
    scryfallId,
    zone: PACKAGE_ZONE,
    isCommander: false,
    isPartner: false,
    // The package names the printing: its author's choice, not this player's.
    printingSource: "source" as const,
  };
}

/** Stores the cards with the deck's next version and its search row. @returns how many it stored */
function storeCards(
  deckId: string,
  cards: readonly ReturnType<typeof addCardPayload>[]
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.deckCard.createMany({
      data: cards.map((card) => ({ ...card, deckId })),
    });
    // Unconditional: the apply takes no version from the client.
    await tx.deck.update({ where: { id: deckId }, data: deckVersionStep() });
    await syncDeckSearchRows(tx, [deckId]);
    return count;
  });
}

/** Add only reviewed, still-legal package cards to an owned deck. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const authentication = await requireAuth();
    if (authentication.error) return authentication.error;
    const jsonBody = await readJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const body = ApplyRequestSchema.safeParse(jsonBody.value);
    if (!body.success) {
      return NextResponse.json({ error: "Invalid apply request" }, { status: 400 });
    }

    const { packageId } = await context.params;
    if (!packageId || packageId.length > 50) {
      return NextResponse.json({ error: "Invalid package id" }, { status: 400 });
    }

    const userId = authentication.session.user.id;
    const ownDeck = { id: body.data.deckId, userId };
    const deck = await prisma.deck.findFirst({ where: ownDeck, select: { format: true } });
    if (!deck) return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    const format = DeckFormatSchema.safeParse(deck.format);
    if (!format.success) {
      return NextResponse.json({ error: "Unsupported deck format" }, { status: 422 });
    }

    const cardPackage = await prisma.cardPackage.findFirst({
      where: { id: packageId, OR: [PUBLIC_PACKAGE, { authorId: userId }] },
      select: { cards: { select: {
        scryfallId: true, name: true, quantity: true, colorIdentity: true,
        isBanned: true, isBasicLand: true,
      } } },
    });
    if (!cardPackage) {
      return NextResponse.json({ error: "Card package not found" }, { status: 404 });
    }

    const acceptedIds = new Set(body.data.acceptedScryfallIds);
    const acceptedCards = await verifyPackageCards(
      cardPackage.cards.filter((card) => acceptedIds.has(card.scryfallId)),
      format.data
    );
    const rule = await ruleForCopy({ userId, deckId: ownDeck.id }, body.data.printings, [
      ...new Set(acceptedCards.map(({ name }) => name)),
    ]);
    if (!rule.ok) return rule.response;

    // Read after Scryfall's answers, which take seconds: the copy limit counts the deck as it is now.
    const deckCards = await readDeckCards(ownDeck);
    if (!deckCards) return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    const preview = previewCardPackage(
      acceptedCards,
      packagePreviewContextOf(format.data, deckCards)
    );
    const readyCards = acceptedCards.filter(
      (_card, index) => preview.cards[index]?.status === "ready"
    );
    if (readyCards.length === 0) {
      return NextResponse.json({ addedCount: 0, blockedCount: preview.blockedCount });
    }

    const rows = readyCards.map(rowOf);
    const copy = copyUnderRule(rule, rows, deckCards);
    if (!copy.ok) return copy.response;
    const { ruled } = copy;

    const addedCount = await storeCards(
      ownDeck.id,
      // Scryfall's fields, as the builder saves them: the deck's checks read the row alone.
      rows.map((row, index) =>
        addCardPayload({ ...row, ...ruled?.columns.get(index) })
      )
    );
    return NextResponse.json({
      addedCount,
      blockedCount: preview.blockedCount,
      ...(ruled && { printings: ruled.printings }),
    });
  } catch (error) {
    logger.error("Unexpected error", "POST /api/community/card-packages/:packageId/apply", error);
    return NextResponse.json({ error: "Failed to apply card package" }, { status: 500 });
  }
}
