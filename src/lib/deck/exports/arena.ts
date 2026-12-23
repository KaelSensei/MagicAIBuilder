/**
 * The MTG Arena deck export: `Companion`, `Commander`, `Deck` and `Sideboard`
 * sections, each card line with its Arena set code and collector number, or
 * neither (I-50 requirement 3.5).
 *
 * Deck interchange. The deck's format decides on the sideboard. Brawl decks
 * have none (Wizards of the Coast, "Brawl",
 * https://magic.wizards.com/en/formats/brawl, read 2026-12-04: "Brawl decks do
 * not have a sideboard"), as Commander games use none (CR 903.12a, 903.5f), so
 * a deck of a format with a commander is a Brawl list and leaves its sideboard
 * out. A constructed deck may have one (CR 100.4a): it follows the deck, under
 * `Sideboard` (Draftsim, "How to Import and Copy Decks into MTG Arena",
 * updated 2025-12-31, https://draftsim.com/mtg-arena-import-deck, read
 * 2026-12-23). Considering cards are always left out.
 *
 * The companion starts the game outside the deck (CR 702.139a) and goes under
 * `Companion`. In a constructed deck it is one of the sideboard's cards, and
 * Arena writes that one copy in both sections (MTG Arena Zone,
 * https://mtgazone.com/importing-decklists-with-companions-and-lurrus-of-the-dream-den/,
 * read 2026-12-23). Wizards publishes no specification of the text, and no
 * person has recorded an import yet (`verified-imports.ts`). Not
 * responsible for: names per layout (`name-rules.ts`), where a printing
 * stands on Arena (`arena-printing.ts`), or choosing another printing Arena
 * has (requirement 2.3, not done).
 *
 * @module deck/exports/arena
 */
import { getFormatConfig } from "@/lib/deck/formats";
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { arenaPrintingOf } from "./arena-printing";
import { cardLineWriter, type CardLineWriter } from "./card-line";
import {
  platformFactsOf,
  textDownload,
  type ExportContext,
  type ExportNotice,
  type ExportResult,
} from "./contract";
import { droppedZone, leftoverCommandersMoved } from "./notices";
import {
  sideboardApartFromCompanion,
  sideboardWithCompanion,
  type ZoneEntry,
} from "./sideboard";

/** Arena's section headings, in the order the export writes them. */
const SECTIONS = ["Companion", "Commander", "Deck", "Sideboard"] as const;

/** One of {@link SECTIONS}. */
type ArenaSection = (typeof SECTIONS)[number];

/** One card the export writes on a line of its own, with its copies. */
interface ArenaEntry extends ZoneEntry {
  readonly section: ArenaSection;
}

/** Whether the deck's format has a sideboard (CR 100.4a, 903.5f). */
function hasSideboard(deck: Pick<Deck, "format">): boolean {
  return getFormatConfig(deck.format).sideboardSize > 0;
}

/**
 * Arena's card lines: `<qty> <name> (CODE) NUM` when Arena lists the
 * printing and the context gives its set code and collector number,
 * `<qty> <name>` otherwise.
 */
function arenaLineWriter(context: ExportContext): CardLineWriter {
  const nameLine = cardLineWriter("arena", context);
  return (card, qty) => {
    const printing = arenaPrintingOf(card, context);
    const line = nameLine(card, qty);
    if (printing.kind !== "onArena" || printing.setAndNumber === null) {
      return line;
    }
    return `${line} ${printing.setAndNumber}`;
  };
}

/** The entry of a one-copy card in `section`, or none when the slot is empty. */
function oneCopy(section: ArenaSection, card: DeckCard | null): ArenaEntry[] {
  return card ? [{ section, card, quantity: 1 }] : [];
}

/**
 * The cards the export writes, each copy once, in the order it writes them:
 * the companion, the commander and partner, the main deck, then the sideboard
 * of a format that has one, without the companion's copy.
 */
function writtenEntries(stored: Deck): readonly ArenaEntry[] {
  const deck = deckAsItsFormatReadsIt(stored);
  const mainDeck = deck.cards
    .filter((card) => card.zone === "main")
    .map((card): ArenaEntry => ({
      section: "Deck",
      card,
      quantity: card.quantity,
    }));
  const sideboard = hasSideboard(deck) ? sideboardApartFromCompanion(deck) : [];
  return [
    ...oneCopy("Companion", deck.companion),
    ...oneCopy("Commander", deck.commander),
    ...oneCopy("Commander", deck.partner),
    ...mainDeck,
    ...sideboard.map((entry): ArenaEntry => ({
      section: "Sideboard",
      ...entry,
    })),
  ];
}

/**
 * The rows under one heading. The `Sideboard` repeats the companion, whose one
 * copy Arena lists in both sections.
 */
function rowsUnder(
  section: ArenaSection,
  deck: Deck,
  entries: readonly ArenaEntry[]
): readonly ZoneEntry[] {
  if (section === "Sideboard") {
    return hasSideboard(deck) ? sideboardWithCompanion(deck) : [];
  }
  return entries.filter((entry) => entry.section === section);
}

/**
 * What the player should know about one written card before copying: a
 * `notOnPlatform` notice when Arena does not list its printing, and a
 * `brawlIllegal` notice when the file is a Brawl list and Scryfall's
 * `legalities.brawl` says the card is not legal in Brawl. Brawl's card pool and banned list are the format's own,
 * which the Comprehensive Rules leave to it (CR 903.12b); Scryfall carries
 * them per card (https://scryfall.com/docs/api/cards, read 2026-11-10). An
 * unknown legality gives no notice.
 */
function cardNotices(
  entry: ArenaEntry,
  context: ExportContext,
  isBrawlList: boolean
): ExportNotice[] {
  const notices: ExportNotice[] = [];
  const concerned = { cardName: entry.card.name, quantity: entry.quantity };
  if (arenaPrintingOf(entry.card, context).kind === "notOnArena") {
    notices.push({ kind: "notOnPlatform", ...concerned });
  }
  if (
    isBrawlList &&
    platformFactsOf(entry.card, context)?.brawlLegal === false
  ) {
    notices.push({ kind: "brawlIllegal", ...concerned });
  }
  return notices;
}

/**
 * The MTG Arena text: each non-empty section under its heading, the
 * `Deck` heading always, sections apart by a blank line.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings
 */
export function exportArena(deck: Deck, context: ExportContext): string {
  const cardLine = arenaLineWriter(context);
  const entries = writtenEntries(deck);
  return SECTIONS.flatMap((section) => {
    const lines = rowsUnder(section, deck, entries).map((entry) =>
      cardLine(entry.card, entry.quantity)
    );
    if (lines.length === 0 && section !== "Deck") return [];
    return [[section, ...lines].join("\n")];
  }).join("\n\n");
}

/**
 * How much of an Arena export Arena lists (I-50 requirement 3.5), in copies
 * of the cards the export writes: companion, commander, partner, main
 * deck and the sideboard of a format that has one. `onArena` plus the copies of the `notOnPlatform` notices plus
 * `unchecked` make `total`.
 */
export interface ArenaCoverage {
  /** Copies whose stored printing Arena lists. */
  readonly onArena: number;
  /** Copies the export writes. */
  readonly total: number;
  /** Copies whose printing the export context holds no facts for. */
  readonly unchecked: number;
}

/**
 * The share of `deck`'s Arena export that Arena lists, which the export
 * dialog shows whatever it is (I-50 open question 6: showing the share is
 * the honest default).
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings
 */
export function arenaCoverage(
  deck: Deck,
  context: ExportContext
): ArenaCoverage {
  let onArena = 0;
  let total = 0;
  let unchecked = 0;
  for (const entry of writtenEntries(deck)) {
    const { kind } = arenaPrintingOf(entry.card, context);
    total += entry.quantity;
    if (kind === "onArena") onArena += entry.quantity;
    if (kind === "unchecked") unchecked += entry.quantity;
  }
  return { onArena, total, unchecked };
}

/**
 * The `cardDropped` notices of the sideboard when the format has none, but for
 * the row named like the companion. In constructed play the companion is revealed from outside the
 * game (CR 702.139a), where the sideboard's cards are (CR 400.11a), so a list
 * made for it repeats the companion in its sideboard. That row is the
 * companion's copy, which the export writes under `Companion`, not a card it
 * leaves out; Commander games have no sideboard of their own (CR 903.5f).
 */
function droppedSideboard(deck: Deck): ExportNotice[] {
  if (hasSideboard(deck)) return [];
  const companionName = deck.companion?.name;
  const cards = deck.cards.filter((card) => card.name !== companionName);
  return droppedZone({ cards }, "sideboard");
}

/**
 * The MTG Arena export as an {@link ExportResult}. Each card it writes whose
 * printing Arena does not list, or that a Brawl list holds although it is not
 * legal in Brawl, keeps its line and gets a notice; then the Sideboard and Considering cards it
 * leaves out each get a `cardDropped` notice, but for the companion's
 * sideboard copy.
 */
export function arenaExport(deck: Deck, context: ExportContext): ExportResult {
  const isBrawlList = !hasSideboard(deck);
  return {
    content: exportArena(deck, context),
    ...textDownload(deck, "arena"),
    notices: [
      ...leftoverCommandersMoved(deck),
      ...writtenEntries(deck).flatMap((entry) =>
        cardNotices(entry, context, isBrawlList)
      ),
      ...droppedSideboard(deck),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}
