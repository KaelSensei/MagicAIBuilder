/**
 * The XMage `.dck` deck export (I-50 requirement 3.2).
 *
 * Deck interchange. XMage's own deck file, as `DckDeckImporter` reads it and
 * `XmageDeckExporter` writes it (master 546f424, read 2026-12-06; the
 * importer read again at 7cc68b6 the same day):
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/importer/DckDeckImporter.java
 * and
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/exporter/XmageDeckExporter.java.
 * A `NAME:` line, the deck name kept on one line, then one line per card
 * matching
 * `(SB:)?\s*(\d*)\s*\[([^]:]+):([^]:]+)\]\s*(.*)\s*$`: `N [SET:NUM] Name`
 * for the main deck and `SB: N [SET:NUM] Name` for the sideboard.
 *
 * In a format with a commander, XMage's Commander validator reads the
 * commanders from the sideboard and accepts 1 to 3 cards there, one of them
 * a companion at most (`AbstractCommander.validate`,
 * https://github.com/magefree/mage/blob/master/Mage.Server.Plugins/Mage.Deck.Constructed/src/mage/deck/AbstractCommander.java).
 * So the sideboard holds the commander, the partner or Background and the
 * companion, and nothing else: the deck's sideboard and Considering cards are
 * left out, each with a notice. In a format with none, the sideboard is the
 * deck's own, companion first, and only the Considering cards are left out.
 * Not responsible for: XMage's `LAYOUT` lines, which only arrange its deck
 * editor.
 *
 * @module deck/exports/xmage
 */
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import type { ExportContext, ExportNotice, ExportResult } from "./contract";
import { exportName } from "./name-rules";
import { commandersMovedToMainDeck, droppedZone } from "./notices";
import { printingOf } from "./printing";
import { sideboardWithCompanion, type ZoneEntry } from "./sideboard";
import { commanderEntries, mainDeckEntries } from "./zone-entries";

/**
 * The bracket of a card whose printing is not known: `[?:N]`, numbered by the
 * card's line. `DckDeckImporter` skips, without a word, a line with no
 * `[SET:NUM]` bracket, since no other pattern matches it. With a bracket it
 * looks the card up by set and number first and, when that finds nothing, by
 * name (`CardRepository.findPreferredCoreExpansionCard`). `?` is no set code,
 * so the card is found by its name, in the printing XMage prefers.
 *
 * XMage's import report gives each such card two lines: "can't find card by
 * number, will try to replace", then "replaced to [SET:NUM] Name"
 * (`DckDeckImporter.java` L94–110). XMage keeps each replacement and applies
 * it to every later line holding the same bracket (L45–51, L111–116). A
 * bracket shared by two lines, as a single `[?:?]` was, makes the later card
 * read as the earlier card's printing, "found outdated card number or name"
 * (L87–91), so it is looked up by name preferring the earlier card's set,
 * and its own replacement then chains on to the next line. The line number
 * keeps every bracket its own: `[?:1]` never occurs inside `[?:10]`, since
 * the closing bracket follows the number. The deck editor's Load and the
 * table dialogs import with auto-fix, so XMage then saves the file again with
 * each card's replacement (`PlainTextDeckImporter.java` L57–61). Both read on
 * master 7cc68b6, 2026-12-06; the importer read again on 2026-12-07, last
 * changed in fd8d5ab:
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/importer/DckDeckImporter.java
 * and
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/importer/PlainTextDeckImporter.java.
 *
 * @param lineNumber - the card line's number in the file, from 1, the
 *   `NAME:` line not counted
 */
function unknownPrinting(lineNumber: number): string {
  return `[?:${lineNumber}]`;
}

/**
 * `[SET:NUM]` of the card's printing: Scryfall's set code upper-cased, as
 * XMage writes its own (`[ZNR:177]` in XMage's sample `testdeck.dck`), or
 * {@link unknownPrinting}. A code XMage does not share with Scryfall falls
 * back to the name the same way.
 */
function bracketOf(
  card: DeckCard,
  lineNumber: number,
  context: ExportContext
): string {
  const printing = printingOf(card, context);
  if (printing === null) return unknownPrinting(lineNumber);
  return `[${printing.setCode.toUpperCase()}:${printing.collectorNumber}]`;
}

/**
 * One card line, `N [SET:NUM] Name`, without the `SB:` prefix; `lineNumber`
 * as {@link unknownPrinting} reads it.
 */
function cardLine(
  entry: ZoneEntry,
  lineNumber: number,
  context: ExportContext
): string {
  const name = exportName("xmage", entry.card, context);
  return `${entry.quantity} ${bracketOf(entry.card, lineNumber, context)} ${name}`;
}

/**
 * Where the `.dck` file puts the deck's cards, and the notices for the cards
 * it moves or leaves out, in that order.
 */
interface DckLayout {
  readonly main: readonly ZoneEntry[];
  readonly sideboard: readonly ZoneEntry[];
  readonly notices: readonly ExportNotice[];
}

/**
 * The sideboard XMage's Commander validator expects: the commanders, then
 * the companion (CR 702.139a: it starts the game outside it), one copy each.
 */
function commandZoneOf(deck: Deck): readonly ZoneEntry[] {
  const companion = deck.companion === null ? [] : [deck.companion];
  return [
    ...commanderEntries(deck),
    ...companion.map((card) => ({ card, quantity: 1 })),
  ];
}

/**
 * The deck's cards other than the companion's own rows, for the sideboard
 * notices: a deck may hold its companion in the sideboard too, and that card
 * is written as the companion, so it is neither dropped nor reported.
 */
function withoutCompanionRows(deck: Deck): Pick<Deck, "cards"> {
  const companionName = deck.companion?.name;
  return { cards: deck.cards.filter((card) => card.name !== companionName) };
}

/**
 * A format with a commander: the sideboard is the command zone, so the
 * deck's own sideboard and Considering cards are left out, sideboard first.
 */
function commanderLayout(deck: Deck): DckLayout {
  return {
    main: mainDeckEntries(deck),
    sideboard: commandZoneOf(deck),
    notices: [
      ...droppedZone(withoutCompanionRows(deck), "sideboard"),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}

/**
 * A format with no commander: a real sideboard, of at most 15 cards (CR
 * 100.4a), which XMage's constructed validator checks
 * (`Constructed.validate`, master 7cc68b6, read 2026-12-06:
 * https://github.com/magefree/mage/blob/master/Mage/src/main/java/mage/cards/decks/Constructed.java).
 * The companion and the sideboard keep their place, and only the
 * Considering cards are left out. A commander the deck kept from another
 * format (`setFormat` keeps it) has no command zone to go to: it goes first
 * in the main deck, with a notice, as the playtest deals it into the library
 * (`lib/playtest/deal.ts`).
 */
function constructedLayout(deck: Deck): DckLayout {
  return {
    main: [...commanderEntries(deck), ...mainDeckEntries(deck)],
    sideboard: sideboardWithCompanion(deck),
    notices: [
      ...commandersMovedToMainDeck(deck),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}

/** The layout of `deck`'s format: its sideboard holds the command zone or the sideboard. */
function layoutOf(deck: Deck): DckLayout {
  return getFormatConfig(deck.format).hasCommander
    ? commanderLayout(deck)
    : constructedLayout(deck);
}

/**
 * A run of the line separators XMage's reader ends a line at.
 * `PlainTextDeckImporter` reads the file with Java's `Scanner.nextLine()`
 * (master 889c112), which ends a line at `\r\n` or at any one of `\n`, `\r`,
 * U+2028, U+2029 and U+0085 (`LINE_SEPARATOR_PATTERN`, OpenJDK master, read
 * 2026-12-08:
 * https://github.com/openjdk/jdk/blob/master/src/java.base/share/classes/java/util/Scanner.java).
 */
const LINE_SEPARATORS = /[\r\n\u2028\u2029\u0085]+/g;

/**
 * The `NAME:` line of the deck named `name`, kept on one line: XMage skips a
 * line that is neither a card line nor a known key (`DckDeckImporter.readLine`),
 * so a second line of the name would be lost. A run of line separators reads
 * as one space, as the deck's pages show the name (HTML collapses white
 * space).
 */
function nameLine(name: string): string {
  return `NAME:${name.replaceAll(LINE_SEPARATORS, " ")}`;
}

/**
 * The `.dck` text: `NAME:`, the main-deck lines, then the `SB:` lines, the
 * card lines numbered from 1 across both for {@link unknownPrinting}.
 */
function dckText(
  name: string,
  layout: DckLayout,
  context: ExportContext
): string {
  const firstSideboardLine = layout.main.length + 1;
  return [
    nameLine(name),
    ...layout.main.map((entry, index) => cardLine(entry, index + 1, context)),
    ...layout.sideboard.map(
      (entry, index) =>
        `SB: ${cardLine(entry, firstSideboardLine + index, context)}`
    ),
  ].join("\n");
}

/**
 * A `printingMissing` notice for each card line written with
 * {@link unknownPrinting}, as the file lists them: main deck, then `SB:`.
 */
function printingMissingNotices(
  layout: DckLayout,
  context: ExportContext
): ExportNotice[] {
  return [...layout.main, ...layout.sideboard]
    .filter((entry) => printingOf(entry.card, context) === null)
    .map(({ card, quantity }) => ({
      kind: "printingMissing",
      cardName: card.name,
      quantity,
    }));
}

/**
 * The `.dck` text of `deck`, without a final line break.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   set code, collector number and layout
 */
export function exportXmage(deck: Deck, context: ExportContext): string {
  return dckText(deck.name, layoutOf(deck), context);
}

/**
 * The XMage export as an {@link ExportResult}: a `.dck` text file named
 * after the deck. For a format with a commander, each sideboard card and
 * each Considering card it leaves out gets a `cardDropped` notice, sideboard
 * first. For a format with none, each commander it writes into the main deck
 * gets a `cardMoved` notice, then each Considering card a `cardDropped` one.
 * Each card it writes without a printing then gets a `printingMissing`
 * notice, in file order.
 */
export function xmageExport(deck: Deck, context: ExportContext): ExportResult {
  const layout = layoutOf(deck);
  return {
    content: dckText(deck.name, layout, context),
    fileName: `${underscoreFileStem(deck.name)}.dck`,
    mimeType: "text/plain",
    notices: [...layout.notices, ...printingMissingNotices(layout, context)],
  };
}
