/**
 * The XMage `.dck` deck export (I-50 requirement 3.2).
 *
 * Deck interchange. XMage's own deck file, as `DckDeckImporter` reads it and
 * `XmageDeckExporter` writes it (master 546f424, read 2026-12-06):
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/importer/DckDeckImporter.java
 * and
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/exporter/XmageDeckExporter.java.
 * A `NAME:` line, then one line per card matching
 * `(SB:)?\s*(\d*)\s*\[([^]:]+):([^]:]+)\]\s*(.*)\s*$`: `N [SET:NUM] Name`
 * for the main deck and `SB: N [SET:NUM] Name` for the sideboard.
 *
 * XMage's Commander validator reads the commanders from the sideboard and
 * accepts 1 to 3 cards there, one of them a companion at most
 * (`AbstractCommander.validate`,
 * https://github.com/magefree/mage/blob/master/Mage.Server.Plugins/Mage.Deck.Constructed/src/mage/deck/AbstractCommander.java).
 * So the sideboard holds the commander, the partner or Background and the
 * companion, and nothing else: the deck's sideboard and Considering cards are
 * left out, each with a notice. Not responsible for: XMage's `LAYOUT` lines,
 * which only arrange its deck editor.
 *
 * @module deck/exports/xmage
 */
import type { Deck, DeckCard } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import type { ExportContext, ExportResult } from "./contract";
import { exportName } from "./name-rules";
import { droppedZone } from "./notices";
import { printingOf } from "./printing";

/**
 * The bracket of a card whose printing is not known. `DckDeckImporter`
 * skips, without a word, a line with no `[SET:NUM]` bracket, since no other
 * pattern matches it. With a bracket it looks the card up by set and number
 * first and, when that finds nothing, by name
 * (`CardRepository.findPreferredCoreExpansionCard`). `?` is no set code, so
 * the card is found by its name, in the printing XMage prefers.
 */
const UNKNOWN_PRINTING = "[?:?]";

/**
 * `[SET:NUM]` of the card's printing: Scryfall's set code upper-cased, as
 * XMage writes its own (`[ZNR:177]` in XMage's sample `testdeck.dck`), or
 * {@link UNKNOWN_PRINTING}. A code XMage does not share with Scryfall falls
 * back to the name the same way.
 */
function bracketOf(card: DeckCard, context: ExportContext): string {
  const printing = printingOf(card, context);
  if (printing === null) return UNKNOWN_PRINTING;
  return `[${printing.setCode.toUpperCase()}:${printing.collectorNumber}]`;
}

/** One card line, `N [SET:NUM] Name`, without the `SB:` prefix. */
function cardLine(
  card: DeckCard,
  quantity: number,
  context: ExportContext
): string {
  const name = exportName("xmage", card, context);
  return `${quantity} ${bracketOf(card, context)} ${name}`;
}

/**
 * The sideboard XMage's Commander validator expects: the commander, the
 * partner or Background (CR 702.124a: two commanders), and the companion
 * (CR 702.139a: it starts the game outside it). One copy each.
 */
function sideboardOf(deck: Deck): readonly DeckCard[] {
  return [deck.commander, deck.partner, deck.companion].filter(
    (card): card is DeckCard => card !== null
  );
}

/**
 * The `.dck` text of `deck`, without a final line break.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   set code, collector number and layout
 */
export function exportXmage(deck: Deck, context: ExportContext): string {
  return [
    `NAME:${deck.name}`,
    ...deck.cards
      .filter((card) => card.zone === "main")
      .map((card) => cardLine(card, card.quantity, context)),
    ...sideboardOf(deck).map((card) => `SB: ${cardLine(card, 1, context)}`),
  ].join("\n");
}

/**
 * The deck's sideboard cards other than the companion's own row: a deck may
 * hold its companion in the sideboard too, and that card is written as the
 * companion, so it is neither dropped nor reported.
 */
function sideboardLeftOut(deck: Deck): Pick<Deck, "cards"> {
  const companionName = deck.companion?.name;
  return {
    cards: deck.cards.filter(
      (card) => card.zone === "sideboard" && card.name !== companionName
    ),
  };
}

/**
 * The XMage export as an {@link ExportResult}: a `.dck` text file named
 * after the deck. Each sideboard card and each Considering card it leaves out
 * gets a `cardDropped` notice, sideboard first.
 */
export function xmageExport(deck: Deck, context: ExportContext): ExportResult {
  return {
    content: exportXmage(deck, context),
    fileName: `${underscoreFileStem(deck.name)}.dck`,
    mimeType: "text/plain",
    notices: [
      ...droppedZone(sideboardLeftOut(deck), "sideboard"),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}
