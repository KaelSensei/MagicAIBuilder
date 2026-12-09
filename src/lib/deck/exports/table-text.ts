/**
 * The table text deck export (I-50 requirement 3.6): the text a browser
 * table's paste box reads, TableCommander's first.
 *
 * Deck interchange. TableCommander's import reads section headers, among them
 * `Commander` and `Companion`, written as bare words over `N Name` lines,
 * with a blank line between sections, and it uses a line's `(SET) NUM` when
 * present and ignores one that matches nothing (TableCommander, "Importing
 * Decks", https://tablecommander.com/docs/decks/importing, read 2026-12-09;
 * I-50 source 17). It names no Partner heading, so both commanders go under
 * `Commander` (3.6). The sideboard goes in, under the `Sideboard` heading the
 * same page names, only when the player ticks it (Destinations table);
 * otherwise its cards are left out with a notice, as the Considering cards
 * always are (1.3).
 * Not responsible for: each layout's name (`name-rules.ts`), Untap.in, whose
 * paste format is unverified (3.6), or the tick itself
 * (`ExportTableTextOptions`).
 *
 * @module deck/exports/table-text
 */
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import {
  NO_EXPORT_OPTIONS,
  textDownload,
  type ExportContext,
  type ExportNotice,
  type ExportOptions,
  type ExportResult,
} from "./contract";
import { exportName } from "./name-rules";
import {
  commandersMovedToMainDeck,
  droppedZone,
  printingsMissing,
} from "./notices";
import { printingOf } from "./printing";
import { withoutCompanionRows, type ZoneEntry } from "./sideboard";
import { commanderEntries, mainDeckEntries } from "./zone-entries";

/** A heading TableCommander's import reads. */
type TableTextHeading = "Commander" | "Companion" | "Deck" | "Sideboard";

/** One section of the file: a heading and the cards written under it. */
interface Section {
  readonly heading: TableTextHeading;
  readonly entries: readonly ZoneEntry[];
}

/**
 * What the file holds, section by section, and the notices for the cards it
 * moves or leaves out, in that order.
 */
interface TableTextLayout {
  readonly sections: readonly Section[];
  readonly notices: readonly ExportNotice[];
}

/**
 * The companion, one copy, or nothing without one. It starts the game
 * outside the deck (CR 702.139a), so it has its own heading.
 */
function companionEntries(deck: Pick<Deck, "companion">): readonly ZoneEntry[] {
  return deck.companion === null ? [] : [{ card: deck.companion, quantity: 1 }];
}

/**
 * The notices of the cards the file leaves out: the sideboard unless the
 * player includes it, but for a row holding the companion, which the file
 * writes under `Companion`, then the Considering cards, always.
 */
function leftOut(deck: Deck, options: ExportOptions): readonly ExportNotice[] {
  const sideboard = options.includeSideboard
    ? []
    : droppedZone(withoutCompanionRows(deck), "sideboard");
  return [...sideboard, ...droppedZone(deck, "maybeboard")];
}

/**
 * A format with a commander: the commander and the partner or Background
 * (CR 903.3, CR 702.124a) under `Commander`, then the companion, then the
 * main deck.
 */
function commanderLayout(deck: Deck): TableTextLayout {
  return {
    sections: [
      { heading: "Commander", entries: commanderEntries(deck) },
      { heading: "Companion", entries: companionEntries(deck) },
      { heading: "Deck", entries: mainDeckEntries(deck) },
    ],
    notices: [],
  };
}

/**
 * A format with no commander: a table puts a `Commander` card in the command
 * zone, which the format does not play, so a commander the deck kept from
 * another format (`setFormat` keeps it) goes first under `Deck`, with a
 * notice, as the playtest deals it into the library (`lib/playtest/deal.ts`)
 * and the Forge and XMage exports write it.
 */
function constructedLayout(deck: Deck): TableTextLayout {
  return {
    sections: [
      { heading: "Companion", entries: companionEntries(deck) },
      {
        heading: "Deck",
        entries: [...commanderEntries(deck), ...mainDeckEntries(deck)],
      },
    ],
    notices: commandersMovedToMainDeck(deck),
  };
}

/**
 * The cards the table text writes under `Sideboard` when the player includes
 * the sideboard: every sideboard row in deck order, but a row holding the
 * companion, which the file writes once, under `Companion`. The export
 * dialog offers the choice only when this holds a card.
 *
 * @param deck - the deck exported; only its companion and its card rows are
 *   read
 */
export function tableTextSideboard(
  deck: Pick<Deck, "cards" | "companion">
): readonly ZoneEntry[] {
  return withoutCompanionRows(deck)
    .cards.filter((card) => card.zone === "sideboard")
    .map((card) => ({ card, quantity: card.quantity }));
}

/**
 * The `Sideboard` section, after the deck, when the player includes the
 * sideboard; none otherwise (Destinations table: "Sideboard only if ticked").
 */
function sideboardSections(
  deck: Deck,
  options: ExportOptions
): readonly Section[] {
  if (!options.includeSideboard) return [];
  return [{ heading: "Sideboard", entries: tableTextSideboard(deck) }];
}

/**
 * The layout of `deck`'s format, with or without a `Commander` section, then
 * the sideboard when the player includes it; its notices are the format's
 * moves, then the cards left out.
 */
function layoutOf(deck: Deck, options: ExportOptions): TableTextLayout {
  const layout = getFormatConfig(deck.format).hasCommander
    ? commanderLayout(deck)
    : constructedLayout(deck);
  return {
    sections: [...layout.sections, ...sideboardSections(deck, options)],
    notices: [...layout.notices, ...leftOut(deck, options)],
  };
}

/**
 * One card line: `N Name`, then ` (SET) NUM` when the context knows the
 * card's printing, the set code in capitals as TableCommander's example
 * `4 Lightning Bolt (2XM) 123` writes it.
 */
function cardLine(entry: ZoneEntry, context: ExportContext): string {
  const line = `${entry.quantity} ${exportName("tabletext", entry.card, context)}`;
  const printing = printingOf(entry.card, context);
  if (printing === null) return line;
  return `${line} (${printing.setCode.toUpperCase()}) ${printing.collectorNumber}`;
}

/** Each non-empty section's heading over its card lines, a blank line between two. */
function textOf(sections: readonly Section[], context: ExportContext): string {
  return sections
    .filter(({ entries }) => entries.length > 0)
    .map(({ heading, entries }) =>
      [heading, ...entries.map((entry) => cardLine(entry, context))].join("\n")
    )
    .join("\n\n");
}

/**
 * The table text of `deck` with no option ticked, so without its sideboard,
 * and without a final line break.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   layout, and so its name, and its set code and collector number
 */
export function exportTableText(deck: Deck, context: ExportContext): string {
  return textOf(layoutOf(deck, NO_EXPORT_OPTIONS).sections, context);
}

/**
 * The table text export as an {@link ExportResult}: a `.txt` file named
 * `<deck>_tabletext.txt`. Its notices list, in this order, each commander it
 * writes under `Deck` for a format with no commander, each sideboard card it
 * leaves out unless the player includes the sideboard, each Considering card
 * it leaves out, and each card it writes without a printing, in file order,
 * which the table then picks by name (I-50 requirement 1.2).
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings
 * @param options - what the player chose to add: the sideboard alone
 */
export function tableTextExport(
  deck: Deck,
  context: ExportContext,
  options: ExportOptions
): ExportResult {
  const layout = layoutOf(deck, options);
  return {
    content: textOf(layout.sections, context),
    ...textDownload(deck, "tabletext"),
    notices: [
      ...layout.notices,
      ...printingsMissing(
        layout.sections.flatMap(({ entries }) => entries),
        (card) => printingOf(card, context) === null
      ),
    ],
  };
}
