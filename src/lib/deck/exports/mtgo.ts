/**
 * The Magic Online `.dek` deck export (XML).
 *
 * Deck interchange. Names follow Magic Online's rule in `name-rules.ts`: a
 * split card as `Fire/Ice`, every other multi-face card by its front face.
 * Each `Cards` line's `CatID` is the Magic Online catalogue id of the card's
 * stored printing when Magic Online lists that printing, and `0` otherwise
 * (I-50 slice 6, requirements 2.3 and 3.4). Not responsible for: choosing
 * another printing Magic Online has (2.3's `printingSubstituted`), or where
 * Magic Online wants the commanders (open question 1, the rest of slice 6).
 *
 * @module deck/exports/mtgo
 */
import type { Deck } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import {
  platformFactsOf,
  type ExportContext,
  type ExportNotice,
  type ExportResult,
} from "./contract";
import { exportName, type NamedCard } from "./name-rules";
import { commandersMovedToMainDeck, droppedZone } from "./notices";
import { escapeXmlAttribute } from "./xml";

/** One card the `.dek` file writes on a `Cards` line of its own. */
interface DekEntry {
  readonly card: NamedCard;
  readonly quantity: number;
  readonly sideboard: boolean;
}

/**
 * The cards the file writes, in file order: the commander and the partner,
 * the companion unless a sideboard row already holds it, then every main-deck
 * and sideboard row. Considering cards are left out.
 */
function writtenEntries(deck: Deck): readonly DekEntry[] {
  const entries: DekEntry[] = [];
  if (deck.commander) {
    entries.push({ card: deck.commander, quantity: 1, sideboard: false });
  }
  if (deck.partner) {
    entries.push({ card: deck.partner, quantity: 1, sideboard: false });
  }
  const companion = deck.companion;
  const companionIsInSideboard = deck.cards.some(
    (card) => card.zone === "sideboard" && card.name === companion?.name
  );
  if (companion && !companionIsInSideboard) {
    entries.push({ card: companion, quantity: 1, sideboard: true });
  }
  for (const card of deck.cards) {
    if (card.zone === "maybeboard") continue;
    entries.push({
      card,
      quantity: card.quantity,
      sideboard: card.zone === "sideboard",
    });
  }
  return entries;
}

/**
 * What the export context says of a card's stored printing on Magic Online.
 *
 * - `onMtgo`: the printing's `games` include `mtgo`. `catalogueId` is its
 *   `mtgo_id`, "This card's Magic Online ID (also known as the Catalog ID)",
 *   or null when Scryfall gives none
 *   (https://scryfall.com/docs/api/cards, read 2026-12-10).
 * - `notOnMtgo`: the printing's `games` lack `mtgo`, so its `mtgo_id`, if
 *   any, is not used: the stored printing is used only when the platform
 *   lists it in `games` (I-50 requirement 2.3).
 * - `unchecked`: the context has no facts for the printing: the card has no
 *   Scryfall id, the route did not find it, or the read failed.
 */
type MtgoPrinting =
  | { readonly kind: "onMtgo"; readonly catalogueId: number | null }
  | { readonly kind: "notOnMtgo" }
  | { readonly kind: "unchecked" };

/** Where `card`'s stored printing stands on Magic Online. */
function mtgoPrintingOf(card: NamedCard, context: ExportContext): MtgoPrinting {
  const facts = platformFactsOf(card, context);
  if (facts === undefined) return { kind: "unchecked" };
  if (!facts.games.includes("mtgo")) return { kind: "notOnMtgo" };
  return { kind: "onMtgo", catalogueId: facts.mtgoId };
}

/**
 * The `CatID` of `card`'s line: its printing's Magic Online catalogue id, or
 * 0, the value every line held before I-50 slice 6, when the printing has
 * none Magic Online lists.
 */
function catalogueIdOf(card: NamedCard, context: ExportContext): number {
  const printing = mtgoPrintingOf(card, context);
  if (printing.kind !== "onMtgo") return 0;
  return printing.catalogueId ?? 0;
}

/** MTGO .dek format (XML) */
export function exportMTGO(deck: Deck, context: ExportContext): string {
  const cardXml = writtenEntries(deck)
    .map((entry) => {
      const catId = catalogueIdOf(entry.card, context);
      const name = exportName("mtgo", entry.card, context);
      return `  <Cards CatID="${catId}" Quantity="${entry.quantity}" Sideboard="${entry.sideboard}" Name="${escapeXmlAttribute(name)}" />`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="utf-8"?>
<Deck xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <NetDeckID>0</NetDeckID>
  <PreconstructedDeckID>0</PreconstructedDeckID>
${cardXml}
</Deck>`;
}

/**
 * A `notOnPlatform` notice for each written card whose stored printing Magic
 * Online does not list, in file order.
 */
function notOnMtgoNotices(deck: Deck, context: ExportContext): ExportNotice[] {
  return writtenEntries(deck)
    .filter((entry) => mtgoPrintingOf(entry.card, context).kind === "notOnMtgo")
    .map((entry) => ({
      kind: "notOnPlatform",
      cardName: entry.card.name,
      quantity: entry.quantity,
    }));
}

/**
 * The MTGO export as an {@link ExportResult}, a `.dek` XML file. The
 * commanders are written into the main deck (`Sideboard="false"`) until open
 * question 1 of I-50 settles where MTGO wants them, so each gets a
 * `cardMoved` notice; the Considering cards it leaves out each get a
 * `cardDropped` notice. The companion goes to the sideboard, as MTGO expects.
 * Then each card it writes whose printing Magic Online does not list keeps
 * its line, with `CatID="0"`, and gets a `notOnPlatform` notice, in file
 * order. A card the context has no facts for gets none: nothing says Magic
 * Online lacks its printing.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   games, Magic Online catalogue id and layout
 */
export function mtgoExport(deck: Deck, context: ExportContext): ExportResult {
  return {
    content: exportMTGO(deck, context),
    fileName: `${underscoreFileStem(deck.name)}.dek`,
    mimeType: "application/xml",
    notices: [
      ...commandersMovedToMainDeck(deck),
      ...droppedZone(deck, "maybeboard"),
      ...notOnMtgoNotices(deck, context),
    ],
  };
}
