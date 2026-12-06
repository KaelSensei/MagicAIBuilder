/**
 * The Cockatrice `.cod` deck export (I-50 requirement 3.1).
 *
 * Deck interchange. Cockatrice's own deck file: `cockatrice_deck` version 1
 * with `deckname`, `bannerCard`, `comments` and one `zone` element per
 * non-empty zone. Element and attribute names follow Cockatrice's
 * `DeckList::write`, `DeckList::Metadata::write` and
 * `AbstractDecklistCardNode::writeElement`
 * (https://github.com/Cockatrice/Cockatrice/tree/master/libcockatrice_deck_list/libcockatrice/deck_list,
 * master 418ca28, read 2026-12-06); its reader takes the elements in any
 * order. Cockatrice has no command zone in a deck file: its own Moxfield
 * import (`MoxfieldJsonParser` in
 * `cockatrice/src/client/network/parsers/interface_json_deck_parser.h`)
 * adds each commander to `main` and makes it the banner card, so this export
 * does the same, with a `cardMoved` notice for each. Not responsible for:
 * the deck description in `comments` and Cockatrice's maybeboard zone
 * (follow-ups of I-50 slice 4).
 *
 * @module deck/exports/cockatrice
 */
import type { Deck, DeckCard } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import type { ExportContext, ExportResult } from "./contract";
import { exportName } from "./name-rules";
import { commandersMovedToMainDeck, droppedZone } from "./notices";
import { printingOf } from "./printing";
import { escapeXmlAttribute } from "./xml";

/** Cockatrice indents each nesting level by four spaces, as Qt's auto-formatting does. */
const INDENT = "    ";

/** One `<card>` element: the card and how many copies the zone holds. */
interface ZoneEntry {
  readonly card: DeckCard;
  readonly quantity: number;
}

/** `name="value"`, the value escaped. */
function attribute(name: string, value: string): string {
  return `${name}="${escapeXmlAttribute(value)}"`;
}

/** The deck's commanders, first commander first; each one copy (CR 903.3). */
function commandersOf(deck: Deck): readonly DeckCard[] {
  return [deck.commander, deck.partner].filter(
    (card): card is DeckCard => card !== null
  );
}

/** The `bannerCard` line for the first commander; none without a commander. */
function bannerLines(deck: Deck, context: ExportContext): readonly string[] {
  const [banner] = commandersOf(deck);
  if (banner === undefined) return [];
  const name = escapeXmlAttribute(exportName("cockatrice", banner, context));
  const providerId = attribute("providerId", banner.scryfallId ?? "");
  return [`${INDENT}<bannerCard ${providerId}>${name}</bannerCard>`];
}

/**
 * `setShortName` and `collectorNumber` of the card's printing, when the
 * export context knows it. Cockatrice's card database is built from MTGJSON,
 * whose set codes are Scryfall's upper-cased; its own Moxfield import
 * upper-cases Scryfall's code the same way (`MoxfieldJsonParser`).
 */
function printingAttributes(
  card: DeckCard,
  context: ExportContext
): readonly string[] {
  const printing = printingOf(card, context);
  if (printing === null) return [];
  return [
    attribute("setShortName", printing.setCode.toUpperCase()),
    attribute("collectorNumber", printing.collectorNumber),
  ];
}

/**
 * `uuid`, the printing's Scryfall id, when the deck stores one. Cockatrice
 * resolves a card of a `.cod` file by its name and this id, and takes its
 * own preferred printing without it.
 */
function uuidAttributes(card: DeckCard): readonly string[] {
  return card.scryfallId === undefined
    ? []
    : [attribute("uuid", card.scryfallId)];
}

/** One `<card>` element of a zone, each attribute written only when known. */
function cardLine(entry: ZoneEntry, context: ExportContext): string {
  const attributes = [
    attribute("number", String(entry.quantity)),
    attribute("name", exportName("cockatrice", entry.card, context)),
    ...printingAttributes(entry.card, context),
    ...uuidAttributes(entry.card),
  ];
  return `${INDENT}${INDENT}<card ${attributes.join(" ")}/>`;
}

/** A `<zone>` element with its cards; nothing for an empty zone, as Cockatrice writes none. */
function zoneLines(
  zone: "main" | "side",
  entries: readonly ZoneEntry[],
  context: ExportContext
): readonly string[] {
  if (entries.length === 0) return [];
  return [
    `${INDENT}<zone ${attribute("name", zone)}>`,
    ...entries.map((entry) => cardLine(entry, context)),
    `${INDENT}</zone>`,
  ];
}

/** The `main` zone: the commanders, then the main deck in deck order. */
function mainEntries(deck: Deck): readonly ZoneEntry[] {
  return [
    ...commandersOf(deck).map((card) => ({ card, quantity: 1 })),
    ...deck.cards
      .filter((card) => card.zone === "main")
      .map((card) => ({ card, quantity: card.quantity })),
  ];
}

/**
 * The `side` zone: the companion, which starts the game outside it (CR
 * 702.139a), then the sideboard in deck order. A deck whose sideboard
 * already holds the companion's card writes it once, from the sideboard.
 */
function sideEntries(deck: Deck): readonly ZoneEntry[] {
  const sideboard = deck.cards
    .filter((card) => card.zone === "sideboard")
    .map((card) => ({ card, quantity: card.quantity }));
  const companion = deck.companion;
  if (
    companion === null ||
    sideboard.some(({ card }) => card.name === companion.name)
  ) {
    return sideboard;
  }
  return [{ card: companion, quantity: 1 }, ...sideboard];
}

/**
 * The `.cod` text of `deck`, without a final line break.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   layout, and so its name in Cockatrice
 */
export function exportCockatrice(deck: Deck, context: ExportContext): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<cockatrice_deck version="1">',
    `${INDENT}<deckname>${escapeXmlAttribute(deck.name)}</deckname>`,
    ...bannerLines(deck, context),
    `${INDENT}<comments></comments>`,
    ...zoneLines("main", mainEntries(deck), context),
    ...zoneLines("side", sideEntries(deck), context),
    "</cockatrice_deck>",
  ].join("\n");
}

/**
 * The Cockatrice export as an {@link ExportResult}: a `.cod` XML file named
 * after the deck. Each commander written into `main` gets a `cardMoved`
 * notice, and each Considering card it leaves out a `cardDropped` notice.
 * The companion and the sideboard keep their place in `side`.
 */
export function cockatriceExport(
  deck: Deck,
  context: ExportContext
): ExportResult {
  return {
    content: exportCockatrice(deck, context),
    fileName: `${underscoreFileStem(deck.name)}.cod`,
    mimeType: "application/xml",
    notices: [
      ...commandersMovedToMainDeck(deck),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}
