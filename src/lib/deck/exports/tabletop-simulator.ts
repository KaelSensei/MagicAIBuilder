/**
 * The Tabletop Simulator export (I-50 requirements 4.1 to 4.7): a saved
 * object the game spawns from its Saved Objects folder.
 *
 * Deck interchange. From left to right: each commander face up, the companion
 * face up, the main deck in one face-down pile, then the sideboard and the
 * Considering cards in piles of their own when the player adds them, so a
 * Considering card never reaches the library (1.3). Each card shows
 * Scryfall's picture of the printing the deck holds, linked and never copied
 * (4.1). Not responsible for: the shape of the game's objects
 * (`tabletop-objects.ts`), tokens, which the file does not hold yet (4.6), or
 * telling the player where the file goes (`ExportTabletopOptions`).
 *
 * @module deck/exports/tabletop-simulator
 */
import { getFormatConfig } from "@/lib/deck/formats";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { underscoreFileStem } from "@/lib/text/slug";
import {
  platformFactsOf,
  type ExportContext,
  type ExportNotice,
  type ExportOptions,
  type ExportResult,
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
  type TableCard,
  type TablePile,
  type TablePlace,
} from "./tabletop-objects";
import { commanderEntries, mainDeckEntries } from "./zone-entries";

/** Cards that lie together on the table. One card alone lies as a card. */
interface Spot {
  /** The name of the pile; a card alone shows its own name. */
  readonly pileName: string;
  readonly facing: "up" | "down";
  readonly entries: readonly ZoneEntry[];
}

/** What goes on the table, left to right, and the notices of what moves or stays out. */
interface TableLayout {
  readonly spots: readonly Spot[];
  readonly notices: readonly ExportNotice[];
}

/** A spot for each card, so two commanders lie side by side. */
function faceUpSpots(deck: Deck, entries: readonly ZoneEntry[]): Spot[] {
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
  const spots: readonly Spot[] = [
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

/** The printing's pictures; none when its facts were not read. */
function picturesOf(card: DeckCard, context: ExportContext) {
  return platformFactsOf(card, context)?.pictures ?? [];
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
  spot: Spot,
  place: TablePlace,
  objectOf: (card: DeckCard, place: TablePlace) => TableCard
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
function savedObject(spots: readonly Spot[], context: ExportContext): string {
  const nextSheet = sheetNumbers();
  const objectOf = (card: DeckCard, place: TablePlace): TableCard =>
    tableCard(
      {
        name: exportName("tts", card, context),
        pictures: picturesOf(card, context),
      },
      nextSheet,
      place
    );
  return JSON.stringify({
    ObjectStates: spots.map((spot, index) =>
      spotObject(spot, rowPlace(index, spot.facing), objectOf)
    ),
  });
}

/** An `imageMissing` notice for each card written with no picture, in file order (4.7). */
function picturesMissing(
  spots: readonly Spot[],
  context: ExportContext
): ExportNotice[] {
  return spots
    .flatMap(({ entries }) => entries)
    .filter(({ card }) => picturesOf(card, context).length === 0)
    .map(({ card, quantity }) => ({
      kind: "imageMissing",
      cardName: card.name,
      quantity,
    }));
}

/**
 * The saved object of `deck` as an {@link ExportResult}: a `.json` file named
 * after the deck. Its notices list, in this order, a commander shuffled into
 * the main deck of a format that plays none, the sideboard and the
 * Considering cards left out unless the player adds them, and each card
 * Scryfall has no picture of.
 *
 * @param deck - the deck exported
 * @param context - the platform facts of the deck's printings: each card's
 *   pictures
 * @param options - what the player chose to add: the sideboard, the
 *   Considering cards
 */
export function tabletopSimulatorExport(
  deck: Deck,
  context: ExportContext,
  options: ExportOptions
): ExportResult {
  const { spots, notices } = layoutOf(deck, options);
  return {
    content: savedObject(spots, context),
    fileName: `${underscoreFileStem(deck.name)}.json`,
    mimeType: "application/json",
    notices: [...notices, ...picturesMissing(spots, context)],
  };
}
