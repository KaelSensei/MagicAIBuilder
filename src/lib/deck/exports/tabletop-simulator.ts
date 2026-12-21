/**
 * The Tabletop Simulator export (I-50 requirements 4.1 to 4.7): a saved
 * object the game spawns from its Saved Objects folder.
 *
 * Deck interchange. From left to right: each commander face up, the companion
 * face up, the main deck in one face-down pile, then the sideboard and the
 * Considering cards in piles of their own when the player adds them, so a
 * Considering card never reaches the library (1.3), and last, face up, the
 * tokens and game helpers the cards in the file make (4.6). Each card shows
 * Scryfall's picture of the printing the deck holds, linked and never copied
 * (4.1). Not responsible for: the shape of the game's objects
 * (`tabletop-objects.ts`), which tokens the cards make and a meld card's back
 * (`tabletop-related.ts`), or telling the player where the file goes
 * (`ExportTabletopOptions`).
 *
 * @module deck/exports/tabletop-simulator
 */
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import type {
  ExportContext,
  ExportNotice,
  ExportOptions,
  ExportResult,
} from "./contract";
import { exportName } from "./name-rules";
import { commandersMovedToMainDeck, droppedZone } from "./notices";
import {
  sideboardApartFromCompanion,
  withoutCompanionCopy,
  type ZoneEntry,
} from "./sideboard";
import {
  rowPlace,
  tableCard,
  tablePile,
  type PicturedTableCard,
  type TableCard,
  type TablePile,
  type TablePlace,
} from "./tabletop-objects";
import { tableCardPictures, tablePieces } from "./tabletop-related";
import { commanderEntries, mainDeckEntries } from "./zone-entries";

/**
 * Cards that lie together on the table. One card alone lies as a card.
 * `Entry` is a deck's row while the table is laid out, then a
 * {@link TableEntry} once its pictures are known.
 */
interface Spot<Entry> {
  /** The name of the pile; a card alone shows its own name. */
  readonly pileName: string;
  readonly facing: "up" | "down";
  readonly entries: readonly Entry[];
}

/** One card of a spot as the file writes it, with its copies. */
interface TableEntry {
  /** The name the game shows over it, and its pictures. */
  readonly card: PicturedTableCard;
  /** The card's name in the deck, which an `imageMissing` notice gives. */
  readonly noticeName: string;
  readonly quantity: number;
}

/** What goes on the table, left to right, and the notices of what moves or stays out. */
interface TableLayout {
  readonly spots: readonly Spot<ZoneEntry>[];
  readonly notices: readonly ExportNotice[];
}

/** A spot for each card, so two commanders lie side by side. */
function faceUpSpots(
  deck: Deck,
  entries: readonly ZoneEntry[]
): Spot<ZoneEntry>[] {
  return entries.map((entry) => ({
    pileName: deck.name,
    facing: "up",
    entries: [entry],
  }));
}

/** The companion, which starts the game outside the deck (CR 702.139a). */
function companionEntries(deck: Deck): readonly ZoneEntry[] {
  return deck.companion === null ? [] : [{ card: deck.companion, quantity: 1 }];
}

/** The sideboard's pile, or its notices: the companion's own row is the companion. */
function sideboardLayout(deck: Deck, options: ExportOptions): TableLayout {
  if (!options.includeSideboard) {
    return {
      spots: [],
      notices: droppedZone(withoutCompanionCopy(deck), "sideboard"),
    };
  }
  return {
    spots: [
      {
        pileName: `${deck.name} (sideboard)`,
        facing: "down",
        entries: sideboardApartFromCompanion(deck),
      },
    ],
    notices: [],
  };
}

/** The Considering cards' pile, or their notices. */
function consideringLayout(deck: Deck, options: ExportOptions): TableLayout {
  if (!options.includeConsidering) {
    return { spots: [], notices: droppedZone(deck, "maybeboard") };
  }
  return {
    spots: [
      {
        pileName: `${deck.name} (considering)`,
        facing: "down",
        entries: deck.cards
          .filter((card) => card.zone === "maybeboard")
          .map((card) => ({ card, quantity: card.quantity })),
      },
    ],
    notices: [],
  };
}

/**
 * The whole table. A format with no commander plays no command zone, so a
 * commander the deck kept from another format (`setFormat` keeps it) goes
 * into the main deck with a notice, as the other exports write it.
 */
function layoutOf(deck: Deck, options: ExportOptions): TableLayout {
  const playsCommander = getFormatConfig(deck.format).hasCommander;
  const commanders = commanderEntries(deck);
  const sideboard = sideboardLayout(deck, options);
  const considering = consideringLayout(deck, options);
  const spots: readonly Spot<ZoneEntry>[] = [
    ...faceUpSpots(deck, playsCommander ? commanders : []),
    ...faceUpSpots(deck, companionEntries(deck)),
    {
      pileName: deck.name,
      facing: "down",
      entries: [
        ...(playsCommander ? [] : commanders),
        ...mainDeckEntries(deck),
      ],
    },
    ...sideboard.spots,
    ...considering.spots,
  ];
  return {
    spots: spots.filter(({ entries }) => entries.length > 0),
    notices: [
      ...(playsCommander ? [] : commandersMovedToMainDeck(deck)),
      ...sideboard.notices,
      ...considering.notices,
    ],
  };
}

/** A laid-out spot with each card's name and pictures, as the file writes them. */
function writtenSpot(
  spot: Spot<ZoneEntry>,
  context: ExportContext
): Spot<TableEntry> {
  return {
    ...spot,
    entries: spot.entries.map(({ card, quantity }) => ({
      card: {
        name: exportName("tts", card, context),
        pictures: tableCardPictures(card, context),
      },
      noticeName: card.name,
      quantity,
    })),
  };
}

/**
 * The pile of the tokens and game helpers the cards on the table make (4.6),
 * face up after every other spot; none when they make none.
 */
function tokenSpots(
  deck: Deck,
  spots: readonly Spot<ZoneEntry>[],
  context: ExportContext
): Spot<TableEntry>[] {
  const cards = spots.flatMap(({ entries }) => entries.map(({ card }) => card));
  const pieces = tablePieces(cards, context);
  if (pieces.length === 0) return [];
  return [
    {
      pileName: `${deck.name} (tokens)`,
      facing: "up",
      entries: pieces.map((card) => ({
        card,
        noticeName: card.name,
        quantity: 1,
      })),
    },
  ];
}

/** Numbers from 1, each given once: the pictures of one file. */
function sheetNumbers(): () => number {
  let last = 0;
  return () => {
    last += 1;
    return last;
  };
}

/** The object of one spot: a pile, or the card itself when it holds one copy. */
function spotObject(
  spot: Spot<TableEntry>,
  place: TablePlace,
  objectOf: (card: PicturedTableCard, place: TablePlace) => TableCard
): TableCard | TablePile {
  const cards = spot.entries.flatMap(({ card, quantity }) => {
    const object = objectOf(card, place);
    return Array.from({ length: quantity }, () => object);
  });
  const [only, ...others] = cards;
  return only !== undefined && others.length === 0
    ? only
    : tablePile(spot.pileName, cards, place);
}

/** The save file: the game fills in every other field of a save (`SaveState`). */
function savedObject(spots: readonly Spot<TableEntry>[]): string {
  const nextSheet = sheetNumbers();
  const objectOf = (card: PicturedTableCard, place: TablePlace): TableCard =>
    tableCard(card, nextSheet, place);
  return JSON.stringify({
    ObjectStates: spots.map((spot, index) =>
      spotObject(spot, rowPlace(index, spot.facing), objectOf)
    ),
  });
}

/** An `imageMissing` notice for each card written with no picture, in file order (4.7). */
function picturesMissing(spots: readonly Spot<TableEntry>[]): ExportNotice[] {
  return spots
    .flatMap(({ entries }) => entries)
    .filter(({ card }) => card.pictures.length === 0)
    .map(({ noticeName, quantity }) => ({
      kind: "imageMissing",
      cardName: noticeName,
      quantity,
    }));
}

/**
 * The saved object of `deck` as an {@link ExportResult}: a `.json` file named
 * after the deck. Its notices list, in this order, a commander shuffled into
 * the main deck of a format that plays none, the sideboard and the
 * Considering cards left out unless the player adds them, and each card and
 * token Scryfall has no picture of, in file order.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings and of the
 *   printings they bring to the table: each card's and token's pictures, the
 *   tokens each card makes, and a meld card's meld result
 * @param options - what the player chose to add: the sideboard, the
 *   Considering cards
 */
export function tabletopSimulatorExport(
  deck: Deck,
  context: ExportContext,
  options: ExportOptions
): ExportResult {
  const { spots, notices } = layoutOf(deck, options);
  const written = [
    ...spots.map((spot) => writtenSpot(spot, context)),
    ...tokenSpots(deck, spots, context),
  ];
  return {
    content: savedObject(written),
    fileName: `${underscoreFileStem(deck.name)}.json`,
    mimeType: "application/json",
    notices: [...notices, ...picturesMissing(written)],
  };
}
