/**
 * Adds one copy of a deck row's card to another of the player's decks, through
 * the deck client and the owner-only deck routes.
 *
 * Deck-building context, client use case. It reads the other deck, lets
 * `decideOtherDeckWrite` choose the write, and sends it with the version it
 * read (the deck's optimistic lock, #1400). A 409 means the other deck changed
 * in between: the add is tried once more from a fresh read, then the refusal
 * is reported. The open deck and the store are never written here.
 * Not responsible for: messages, or what the store holds of the other deck.
 *
 * @module deck/add-to-other-deck-write
 */
import { isStaleDeckRefusal } from "@/lib/db/deck-api-answer";
import * as deckApi from "@/lib/db/deck-api";
import { decideOtherDeckWrite } from "@/lib/deck/add-to-other-deck";
import { addCardPayload, apiDeckToStoreDeck } from "@/lib/deck/store-factories";
import { inPrinting } from "@/lib/deck/store-card-faces";
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import type { PrintingSource } from "@/lib/printing/printing-source";

/** One copy of a card for a zone of another deck. */
export interface OtherDeckAddition {
  /**
   * The card, as the open deck's row holds it. Its printing is the one added,
   * unless nobody chose it and the player's rule gives another.
   */
  readonly card: DeckCard;
  /** The deck that receives the copy; never the open deck. */
  readonly deckId: string;
  readonly zone: DeckZone;
}

/** What the other deck holds once the add is done. */
export type OtherDeckAddOutcome =
  /** The copy was stored; `quantity` is the row's stored count. */
  | { readonly kind: "added"; readonly quantity: number }
  /** The deck was at the card's copy limit; nothing was stored. */
  | { readonly kind: "atLimit" };

/**
 * Adds one copy of `card` to a zone of another deck.
 *
 * @param addition - the card, the other deck and the zone
 * @returns `added` with the stored count, or `atLimit` when nothing was stored
 * @throws DeckApiError when a read or a write fails, or a write is refused
 *   twice for a stale version
 */
export function addCardToOtherDeck(
  addition: OtherDeckAddition
): Promise<OtherDeckAddOutcome> {
  return addOnce(addition).catch((error: unknown) => {
    if (!isStaleDeckRefusal(error)) throw error;
    return addOnce(addition);
  });
}

/**
 * The reasons of a printing somebody chose: it goes to the other deck as it is
 * (I-57 requirement 2.1, reasons 1 to 3).
 */
const KEPT_SOURCES: ReadonlySet<PrintingSource> = new Set([
  "explicit",
  "source",
  "pin",
]);

/**
 * The card in the printing it enters the other deck in: the one the player's
 * pin or saved rule gives when nobody chose its own, else its own (I-57 slices 5
 * and 11). An owned copy gives way to a pin only (requirement 2.1).
 */
async function inPrintingToAdd(
  card: DeckCard,
  deckId: string
): Promise<DeckCard> {
  const { printingSource = "legacy" } = card;
  if (KEPT_SOURCES.has(printingSource)) return card;
  try {
    // On demand: the builder's first load has no room for it.
    const { printingsByRule } =
      await import("@/lib/printing/ask-printing-rule");
    const { byName } = await printingsByRule(deckId, [card.name]);
    const columns = byName.get(card.name);
    const isTaken =
      printingSource !== "owned" || columns?.printingSource === "pin";
    return columns && isTaken ? inPrinting(card, columns) : card;
  } catch (error) {
    // Its code did not load: the card keeps the printing it has.
    logger.warn("The printing rule was not followed", "addToOtherDeck", error);
    return card;
  }
}

/** One read-decide-write pass against the other deck as it is now. */
async function addOnce({
  card,
  deckId,
  zone,
}: OtherDeckAddition): Promise<OtherDeckAddOutcome> {
  const deck = apiDeckToStoreDeck(await deckApi.fetchDeck(deckId));
  const write = decideOtherDeckWrite(deck, card, zone);
  const target = { deckId, expectedVersion: deck.version };
  switch (write.kind) {
    case "atLimit":
      return { kind: "atLimit" };
    case "addRow": {
      const added = await inPrintingToAdd(card, deckId);
      const saved = await deckApi.addCard(
        target,
        addCardPayload({ ...added, quantity: 1, zone })
      );
      return { kind: "added", quantity: saved.quantity };
    }
    case "addCopy": {
      const saved = await deckApi.updateCardQuantity(
        target,
        write.rowId,
        write.quantity
      );
      // The route stores at most the copy limit (`copy-limit-write.ts`): a
      // count that did not grow means no copy was added.
      return saved.quantity < write.quantity
        ? { kind: "atLimit" }
        : { kind: "added", quantity: saved.quantity };
    }
    default: {
      const unknownWrite: never = write;
      return unknownWrite;
    }
  }
}
