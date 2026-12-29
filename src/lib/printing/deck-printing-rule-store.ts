/**
 * Where the printing rule of one deck is kept: a `DeckPrintingRule` row, or none when the deck
 * follows its owner's rule (I-57 slice 10).
 *
 * Deck building, Prisma adapter. The caller names the player, and a deck of somebody else reads as
 * one without a rule. Before the migration that creates the table, every deck does: adding a card,
 * applying the rule and copying a deck go on as before the feature.
 *
 * @module printing/deck-printing-rule-store
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import { preferenceOf, ruleOf } from "./printing-preference";
import { PRINTING_PREFERENCE_ROW } from "./printing-preference-row";
import type { PrintingRule } from "./printing-rule";

/** A deck, and the player who must own it. */
export interface OwnedDeckId {
  readonly userId: string;
  readonly deckId: string;
}

/** @returns whether the player owns the deck: false too for a deck that does not exist */
export async function isDeckOf({
  userId,
  deckId,
}: OwnedDeckId): Promise<boolean> {
  const deck = await prisma.deck.findFirst({
    where: { id: deckId, userId },
    select: { id: true },
  });
  return deck !== null;
}

/** @returns the deck's own rule, or null when it has none or the player does not own it */
export async function readDeckPrintingRule({
  userId,
  deckId,
}: OwnedDeckId): Promise<PrintingRule | null> {
  try {
    const stored = await prisma.deckPrintingRule.findFirst({
      where: { deckId, deck: { userId } },
      select: PRINTING_PREFERENCE_ROW,
    });
    return stored && ruleOf(stored);
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

/**
 * Gives a deck a rule of its own, in place of the one it had. Saving it twice changes nothing, and no
 * card of the deck changes (requirement 5.3).
 *
 * @param deckId - a deck the caller has checked the player owns
 */
export async function saveDeckPrintingRule(
  deckId: string,
  rule: PrintingRule
): Promise<void> {
  const fields = preferenceOf(rule);
  await prisma.deckPrintingRule.upsert({
    where: { deckId },
    update: fields,
    create: { deckId, ...fields },
    select: { deckId: true },
  });
}

/** Gives a deck back to its owner's rule. Without a rule of its own, it does nothing. */
export async function removeDeckPrintingRule({
  userId,
  deckId,
}: OwnedDeckId): Promise<void> {
  await prisma.deckPrintingRule.deleteMany({
    where: { deckId, deck: { userId } },
  });
}
