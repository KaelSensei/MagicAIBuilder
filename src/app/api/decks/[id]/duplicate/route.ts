/**
 * `POST /api/decks/[id]/duplicate`: writes a private copy of a deck the caller
 * owns, with all its cards.
 *
 * The copy takes the name the request sends, `{ name }`, which the page words
 * in the player's language (I-04) and the route checks with the rename's rule
 * (`deckNameSchema`); an invalid name is refused with 400, as a rename refuses
 * it. A request without a name, from a client that predates it, gets
 * `${name} (Copy)` as before. A deck a moderator hid is refused with 403: a
 * copy would be the same content, free to be made public again (I-38 slice 9).
 *
 * The copy keeps the deck's settings, its own printing rule included (I-57 slice 10), and every
 * card's printing.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { isHidden } from "@/lib/community/moderation/public-content";
import { prisma } from "@/lib/db/prisma";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import { requireDeckOwner } from "@/lib/auth/helpers";
import { readOptionalJsonBody } from "@/lib/api/json-body";
import { logger } from "@/lib/logger";
import type { RouteParams } from "@/lib/api/route-kit";
import { readDeckPrintingRule } from "@/lib/printing/deck-printing-rule-store";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { duplicateDeckSchema } from "@/lib/validation/deck";

/** The copy's name the request asked for, `undefined` when it sent none, or the 400 to answer. */
type RequestedCopyName =
  | { readonly ok: true; readonly name: string | undefined }
  | { readonly ok: false; readonly response: NextResponse };

/**
 * Reads the copy's name from the request's optional body.
 *
 * @param request - the duplicate request; its body may be empty
 * @returns the name, or the 400 for a body that is not JSON or a name that
 *   breaks the rename's rule
 */
async function requestedCopyName(request: Request): Promise<RequestedCopyName> {
  const body = await readOptionalJsonBody(request);
  if (!body.ok) return body;
  const parsed = duplicateDeckSchema.safeParse(body.value ?? {});
  if (!parsed.success) {
    const details = z.flattenError(parsed.error);
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid request body", details },
        { status: 400 }
      ),
    };
  }
  return { ok: true, name: parsed.data.name };
}

/** Duplicates a deck with all its cards; see the module header for the copy's name. */
export async function POST(request: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  try {
    const ownership = await requireDeckOwner(id);
    if (ownership.error) return ownership.error;

    const copyName = await requestedCopyName(request);
    if (!copyName.ok) return copyName.response;

    const [original, printingRule] = await Promise.all([
      prisma.deck.findUnique({ where: { id }, include: { cards: true } }),
      readDeckPrintingRule({ userId: ownership.userId, deckId: id }),
    ]);

    if (!original) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    if (isHidden(original)) {
      return NextResponse.json(
        { error: "A deck hidden by a moderator cannot be copied" },
        { status: 403 }
      );
    }

    const copy = await prisma.deck.create({
      data: {
        name: copyName.name ?? `${original.name} (Copy)`,
        format: original.format,
        targetBracket: original.targetBracket,
        manualBracket: original.manualBracket,
        budget: original.budget,
        commanderId: original.commanderId,
        commanderName: original.commanderName,
        partnerId: original.partnerId,
        companionId: original.companionId,
        pairingType: original.pairingType,
        // Copied as stored, even one this version cannot read. No theme leaves the column empty.
        theme: original.theme ?? undefined,
        userId: ownership.userId,
        // Named only when there is one: the table may not exist yet.
        ...(printingRule && {
          printingRule: { create: preferenceOf(printingRule) },
        }),
        // Don't copy share settings — new deck starts private
        cards: {
          create: withCurrentCommanderStatus(original).cards.map((card) => ({
            scryfallId: card.scryfallId,
            name: card.name,
            manaCost: card.manaCost,
            cmc: card.cmc,
            typeLine: card.typeLine,
            oracleText: card.oracleText,
            power: card.power,
            toughness: card.toughness,
            colorIdentity: card.colorIdentity,
            isGameChanger: card.isGameChanger,
            isBanned: card.isBanned,
            price: card.price,
            priceEur: card.priceEur,
            imageUri: card.imageUri,
            artCropUri: card.artCropUri,
            category: card.category,
            quantity: card.quantity,
            isCommander: card.isCommander,
            isPartner: card.isPartner,
            zone: card.zone,
            printingSource: card.printingSource,
          })),
        },
      },
      include: { cards: true },
    });

    return NextResponse.json(copy, { status: 201 });
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "POST /api/decks/:id/duplicate"
    );
    return NextResponse.json(
      { error: "Failed to duplicate deck" },
      { status: 500 }
    );
  }
}
