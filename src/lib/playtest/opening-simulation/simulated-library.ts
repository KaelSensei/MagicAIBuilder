/**
 * What the opening simulation plays with: a deck's library reduced to its lands, with the colours
 * each one makes, and its spells, with their mana values and whether they are cheap ramp, beside
 * the rules of the table it is played at (I-21 slices 2 and 4).
 *
 * Context: playtest, the opening simulation. Pure. Every reading is one the deck's statistics
 * already make: the one land definition (`isOpeningHandLand`), Deck Lab's colours of a land as the
 * Mana base check reads them (`classifyRows`, `coloursMadeBy`), the colours the spells ask for
 * (`buildManaAlignment`), the cheap ramp the keep advice counts (`isCheapRamp`) and the usual
 * table (`usualTable`).
 * Not responsible for: mulligans (`keep-policy.ts`), games (`play-openings.ts`), or the mana of
 * rocks, creatures and spells, which the simulation leaves out and the screen says so.
 *
 * @module playtest/opening-simulation/simulated-library
 */
import {
  cardsDrawnBy,
  usualTable,
  type TableSize,
} from "@/lib/deck/cards-drawn";
import { classifyRows, type ClassifiedRow } from "@/lib/deck/classified-rows";
import { coloursMadeBy } from "@/lib/deck/colour-land-sources";
import { landShapeOf } from "@/lib/deck/land-shape";
import { buildManaAlignment, type PipColor } from "@/lib/deck/mana-alignment";
import { identityOf } from "@/lib/deck/mana-base-check";
import { sortedUniqueNames } from "@/lib/deck/sorted-unique-names";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { isFirstMulliganFree } from "@/lib/playtest/free-mulligan";
import { isCheapRamp } from "@/lib/playtest/keep-rules";
import { isOpeningHandLand } from "@/lib/playtest/opening-hand-evidence";

/** The last turn the simulation draws for: I-21 requirement 2.1 reports turns 2 to 5. */
export const LAST_SIMULATED_TURN = 5;

/** One card as the simulation sees it: all it knows of a card is what this holds. */
export type SimulatedCard =
  | {
      readonly kind: "land";
      /** The colours it makes among those the deck asks for, in WUBRG order */
      readonly colours: readonly PipColor[];
    }
  | {
      readonly kind: "spell";
      readonly manaValue: number;
      /** Whether a bracket's keep rule counts it with the lands (`isCheapRamp`) */
      readonly isCheapRamp: boolean;
    };

/** A deck ready to be simulated. */
export interface SimulatedLibrary {
  /** One entry per card, in an order that depends on the cards alone, never on the deck's rows */
  readonly cards: readonly SimulatedCard[];
  /** How many of `cards` are lands */
  readonly lands: number;
  /** The colours the deck's spells and commanders ask for, in WUBRG order */
  readonly colours: readonly PipColor[];
  /** Spells with a land face, counted among the lands: names, sorted, each once */
  readonly spellsThatCanBeLands: readonly string[];
  /** Lands whose colours depend on the opponents, which make none here: sorted, each once */
  readonly landsWithoutKnownColour: readonly string[];
  readonly table: TableSize;
  /** Whether the first mulligan is free (CR 103.5c) */
  readonly firstMulliganFree: boolean;
}

/**
 * Why a deck cannot be simulated: no main-deck card, no land among them, or fewer cards than the
 * last simulated turn has drawn.
 */
export type SimulationGap = "empty-library" | "no-lands" | "library-too-short";

/** A deck ready to be simulated, or what it lacks. */
export type LibraryReading =
  | { readonly kind: "ready"; readonly library: SimulatedLibrary }
  | { readonly kind: "unknown"; readonly reason: SimulationGap };

/** The fewest cards a library needs at a table: those drawn by the last simulated turn. */
export function fewestCardsFor(table: TableSize): number {
  return cardsDrawnBy({ kind: "turn", turn: LAST_SIMULATED_TURN }, table);
}

/** The colours the spells and the commanders ask for, a hybrid symbol asking for both of its own. */
function coloursAskedBy(cards: readonly DeckCard[]): readonly PipColor[] {
  const rows = buildManaAlignment(cards)?.colors ?? [];
  return rows.filter((row) => row.pips > 0).map((row) => row.color);
}

/** One row's card, with only the traits a game reads. */
function simulatedCardOf(
  { row, lab }: ClassifiedRow,
  asked: readonly PipColor[],
  identity: readonly PipColor[]
): SimulatedCard {
  if (!isOpeningHandLand(row))
    return { kind: "spell", manaValue: row.cmc, isCheapRamp: isCheapRamp(row) };
  if (lab.dependsOnOpponents) return { kind: "land", colours: [] };
  const made = coloursMadeBy(lab, identity);
  return {
    kind: "land",
    colours: asked.filter((colour) => made.includes(colour)),
  };
}

/**
 * A card's traits as text: two cards the simulation cannot tell apart have the same one. Cheap ramp
 * comes last, so it only orders spells of one mana value: the "2 to 5 lands" policy, which does not
 * read it, gives a seed the same figures wherever a card is filed.
 */
function traitsOf(card: SimulatedCard): string {
  if (card.kind === "land") return `land ${card.colours.join("")}`;
  const ramp = card.isCheapRamp ? " ramp" : "";
  return `spell ${card.manaValue}${ramp}`;
}

/**
 * Puts the cards in an order their traits alone decide. A saved deck's rows come back in no fixed
 * order, and a shuffle depends on the order it starts from, so without this the same seed would
 * give other figures after a reload (I-21 requirement 1.2). Compared by code unit, not by
 * `localeCompare`, whose order depends on the player's browser.
 */
function inFixedOrder(
  cards: readonly SimulatedCard[]
): readonly SimulatedCard[] {
  return cards
    .map((card) => ({ card, traits: traitsOf(card) }))
    .sort((a, b) => Number(a.traits > b.traits) - Number(a.traits < b.traits))
    .map(({ card }) => card);
}

/** The names of the rows a test picks, sorted, each once. */
function namesWhere(
  rows: readonly ClassifiedRow[],
  picks: (row: ClassifiedRow) => boolean
): readonly string[] {
  return sortedUniqueNames(rows.filter(picks).map(({ row }) => row.name));
}

/** What a library lacks, in the order a player would fix it; null when it can be simulated. */
function findGap(
  cards: number,
  lands: number,
  table: TableSize
): SimulationGap | null {
  if (cards === 0) return "empty-library";
  if (lands === 0) return "no-lands";
  return cards < fewestCardsFor(table) ? "library-too-short" : null;
}

/**
 * Reads a deck for the simulation. The library is the main deck: the commanders start in the
 * command zone (CR 903.6), though the colours they ask for count, and the sideboard and the cards
 * being considered are not in it.
 *
 * A spell with a land face counts as a land, since the player may play that face (CR 712.9). A
 * land whose colours depend on the opponents makes none: there is no opponent here.
 *
 * @example
 * readLibrary(deck);
 * // → { kind: "ready", library: { cards: […99], lands: 38, colours: ["U", "G"], … } }
 *
 * @param deck - the deck as the builder holds it; nothing in it is changed
 * @param table - how many players the games have; the format's usual table unless given
 * @returns the library, or why there is nothing to simulate
 */
export function readLibrary(
  deck: Pick<Deck, "cards" | "format" | "commander" | "partner">,
  table: TableSize = usualTable(deck.format)
): LibraryReading {
  const rows = classifyRows(deck.cards.filter((card) => card.zone === "main"));
  const commanders = [deck.commander, deck.partner].flatMap(
    (card) => card ?? []
  );
  const colours = coloursAskedBy([
    ...commanders,
    ...rows.map(({ row }) => row),
  ]);
  const identity = identityOf(commanders);
  const cards = rows.flatMap((classified) =>
    Array.from({ length: classified.row.quantity }, () =>
      simulatedCardOf(classified, colours, identity)
    )
  );
  const lands = cards.filter((card) => card.kind === "land").length;
  const reason = findGap(cards.length, lands, table);
  if (reason !== null) return { kind: "unknown", reason };
  return {
    kind: "ready",
    library: {
      cards: inFixedOrder(cards),
      lands,
      colours,
      spellsThatCanBeLands: namesWhere(
        rows,
        ({ row }) => landShapeOf(row).kind === "spell-that-can-be-a-land"
      ),
      landsWithoutKnownColour: namesWhere(
        rows,
        ({ row, lab }) => isOpeningHandLand(row) && lab.dependsOnOpponents
      ),
      table,
      firstMulliganFree: isFirstMulliganFree(
        deck.format,
        table === "multiplayer"
      ),
    },
  };
}

/**
 * Whether two readings would give the same figures for a same seed and policy, so that a result can
 * say when the deck it describes has changed. Renaming the deck or reordering its rows changes nothing;
 * another printing of a card does not either.
 */
export function isSameLibrary(
  left: SimulatedLibrary,
  right: SimulatedLibrary
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}
