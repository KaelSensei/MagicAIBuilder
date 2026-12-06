/**
 * The printing an export writes for a card: Scryfall's set code and
 * collector number of the card's stored printing (I-50 requirement 2.1).
 *
 * Deck interchange. The deck stores only the printing's Scryfall id; its set
 * code and collector number come from the export context, read on the server
 * (`GET /api/cards/platform`). Each target formats them its own way:
 * Cockatrice's `setShortName` and `collectorNumber` attributes, XMage's
 * `[SET:NUM]`. Not responsible for: Arena and Magic Online codes, which
 * have their own fields (I-50 slices 3 and 6).
 *
 * @module deck/exports/printing
 */
import type { DeckCard } from "@/lib/deck/types";
import type { ExportContext } from "./contract";

/** A printing as Scryfall names it: `c21` and `263` for Commander 2021's Sol Ring. */
export interface PrintingRef {
  /** Scryfall's set code, lower-case as Scryfall writes it. */
  readonly setCode: string;
  /** Scryfall's collector number; not always digits (`2★`, `DOM-130`). */
  readonly collectorNumber: string;
}

/**
 * The set code and collector number of `card`'s stored printing.
 *
 * @param card - the card exported; only its Scryfall id is read
 * @param context - the platform facts of the deck's printings
 * @returns the printing, or null when the card has no Scryfall id, or the
 *   context has no facts, no set code or no collector number for it
 */
export function printingOf(
  card: Pick<DeckCard, "scryfallId">,
  context: ExportContext
): PrintingRef | null {
  if (card.scryfallId === undefined) return null;
  const facts = context.platforms.get(card.scryfallId);
  if (!facts?.setCode || !facts.collectorNumber) return null;
  return { setCode: facts.setCode, collectorNumber: facts.collectorNumber };
}
