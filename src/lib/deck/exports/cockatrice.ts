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
 * does the same, with a `cardMoved` notice for each. Two additions wait for
 * the player's tick ({@link ExportOptions}): the deck description in
 * `comments`, and the Considering cards in Cockatrice's own `maybeboard`
 * zone, which it never deals into a game. Not responsible for: offering
 * those ticks (`ExportCockatriceOptions` in the export dialog).
 *
 * @module deck/exports/cockatrice
 */
import type { Deck, DeckCard } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import {
  NO_EXPORT_OPTIONS,
  type ExportContext,
  type ExportNotice,
  type ExportOptions,
  type ExportResult,
} from "./contract";
import { exportName } from "./name-rules";
import { commandersMovedToMainDeck, droppedZone } from "./notices";
import { printingOf } from "./printing";
import { sideboardWithCompanion, type ZoneEntry } from "./sideboard";
import { escapeXmlAttribute } from "./xml";

/** Cockatrice indents each nesting level by four spaces, as Qt's auto-formatting does. */
const INDENT = "    ";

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

/**
 * The `comments` element: the deck description, escaped, when the player
 * includes it (3.1); otherwise empty, as Cockatrice writes a deck without
 * comments. Its reader keeps the text whole, line breaks included
 * (`readElementText` in `DeckList::Metadata::readElement`, release 3.1.2).
 */
function commentsLine(deck: Deck, options: ExportOptions): string {
  const comments = options.includeDescription ? deck.description : "";
  return `${INDENT}<comments>${escapeXmlAttribute(comments)}</comments>`;
}

/** A `<zone>` element with its cards; nothing for an empty zone, as Cockatrice writes none. */
function zoneLines(
  zone: "main" | "side" | "maybeboard",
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
 * The `maybeboard` zone: the Considering cards in deck order when the player
 * includes them, none otherwise. Cockatrice keeps this zone in the deck file
 * and its editor ("Maybeboard"), and deals only `main` and `side` into a game
 * (`DECK_ZONE_MAYBEBOARD` and `Server_Player::setupZones`, release 3.1.2,
 * read 2026-12-07), so a Considering card still never reaches play (1.3).
 */
function maybeboardEntries(
  deck: Deck,
  options: ExportOptions
): readonly ZoneEntry[] {
  if (!options.includeConsidering) return [];
  return deck.cards
    .filter((card) => card.zone === "maybeboard")
    .map((card) => ({ card, quantity: card.quantity }));
}

/**
 * The `.cod` text of `deck`, without a final line break.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   layout, and so its name in Cockatrice
 * @param options - what the player chose to add; none by default
 */
export function exportCockatrice(
  deck: Deck,
  context: ExportContext,
  options: ExportOptions = NO_EXPORT_OPTIONS
): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<cockatrice_deck version="1">',
    `${INDENT}<deckname>${escapeXmlAttribute(deck.name)}</deckname>`,
    ...bannerLines(deck, context),
    commentsLine(deck, options),
    ...zoneLines("main", mainEntries(deck), context),
    ...zoneLines("side", sideboardWithCompanion(deck), context),
    ...zoneLines("maybeboard", maybeboardEntries(deck, options), context),
    "</cockatrice_deck>",
  ].join("\n");
}

/**
 * A `printingMissing` notice for each card written with no printing at all,
 * in file order: a card the deck stores no Scryfall id for has no `uuid`, so
 * no set code either, and Cockatrice takes the printing it prefers for the
 * name. A `uuid` alone is a printing: Cockatrice resolves the card by it.
 */
function printingMissingNotices(
  deck: Deck,
  options: ExportOptions
): ExportNotice[] {
  return [
    ...mainEntries(deck),
    ...sideboardWithCompanion(deck),
    ...maybeboardEntries(deck, options),
  ]
    .filter(({ card }) => card.scryfallId === undefined)
    .map(({ card, quantity }) => ({
      kind: "printingMissing",
      cardName: card.name,
      quantity,
    }));
}

/**
 * The Cockatrice export as an {@link ExportResult}: a `.cod` XML file named
 * after the deck. Each commander written into `main` gets a `cardMoved`
 * notice. The companion and the sideboard keep their place in `side`, and
 * the Considering cards theirs in `maybeboard` when the player includes
 * them; otherwise each Considering card left out gets a `cardDropped` notice.
 * Each card it writes with no printing then gets a `printingMissing` notice.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings
 * @param options - what the player chose to add: the description, the
 *   Considering cards
 */
export function cockatriceExport(
  deck: Deck,
  context: ExportContext,
  options: ExportOptions
): ExportResult {
  return {
    content: exportCockatrice(deck, context, options),
    fileName: `${underscoreFileStem(deck.name)}.cod`,
    mimeType: "application/xml",
    notices: [
      ...commandersMovedToMainDeck(deck),
      ...(options.includeConsidering ? [] : droppedZone(deck, "maybeboard")),
      ...printingMissingNotices(deck, options),
    ],
  };
}
