/**
 * Each colour's current land sources in a Commander deck, the tapped lands among them, and the
 * lands that cannot be the first land (I-58 requirements 3.5, lands only, 3.6 and 3.8).
 *
 * Context: deck analysis, mana base (I-58 slice 3). Pure and read-only; it sits beside each
 * colour's target (`colour-source-targets.ts`). What a land makes and whether it enters tapped
 * are Deck Lab's facts (`deck-lab/classify-card.ts`), so the check and Deck Lab never disagree.
 * Not responsible for: Karsten's partial sources (Signets, dorks, land ramp and a spell that can
 * be a land at its weight, `colour-partial-sources.ts`; Treasure makers, not classified yet), or
 * the words on screen (`components/deck/ManaBaseSourceTargets.tsx`).
 *
 * The rules, from the I-58 spec and Karsten's article [3]:
 * - **A land.** A card Deck Lab plays as a land, a tapped land or a fetch land: each copy is one
 *   full source of every colour it makes. A fetch land counts for the colours of the lands it can
 *   find. A modal double-faced card with a land back is a spell that can be a land (2.7) and is
 *   not a full source here.
 * - **Which colours.** A land of "your commander's color identity" (Command Tower) makes each
 *   colour of the identity (CR 903.4); a land of any colour makes all five.
 * - **Tapped.** "Tapped lands count from turn 2" [3] (3.6): a land that enters tapped is counted,
 *   and named, so the player sees how many cannot pay on the turn they arrive.
 * - **Not the first land.** A land that returns or sacrifices a land as it enters, or that asks for
 *   mana to stay, cannot be the first land (`first-land.ts`), so it "is not a turn-1 source" (3.8).
 *   It is still a source, and it is named under its class, whatever colours it makes.
 * - **A one-mana driver.** "A one-mana driver counts untapped sources only" (3.6): a tapped land
 *   cannot pay on turn 1, nor can a land that is not the first land, so `sourcesForDriver` leaves
 *   both out for a colour whose driver costs 1.
 * - **Not checked.** A land whose colours depend on an opponent's lands, such as Exotic Orchard,
 *   counts in no colour and is named: the deck cannot see the opponents' lands (3.5, 3.9).
 *
 * Source [3]: Frank Karsten, "How Many Sources Do You Need to Consistently Cast Your Spells? A
 * 2022 Update", TCGplayer, 2022-08-02, updated 2025-02-13, read 2026-11-10 (the URL is
 * `MANA_BASE_SOURCE_URLS.sourceCounts`).
 *
 * @module deck/colour-land-sources
 */
import { classifyCard } from "@/lib/deck-lab/classify-card";
import type { LabCard, LabKind } from "@/lib/deck-lab/types";

import {
  FIRST_LAND_BLOCKERS,
  firstLandBlockerOf,
  type FirstLandBlocker,
} from "./first-land";
import { PIP_COLORS, type PipColor } from "./mana-alignment";
import { sortedUniqueNames } from "./sorted-unique-names";
import type { DeckCard } from "./types";

/** One colour's full land sources now, and those among them that enter tapped (3.5, 3.6). */
export interface ColourLandSources {
  readonly colour: PipColor;
  /** Land copies that make the colour */
  readonly lands: number;
  /** Of those, the copies that enter tapped: Karsten counts them from turn 2 */
  readonly tapped: number;
  /** The tapped lands' names, sorted, each once */
  readonly tappedNames: readonly string[];
  /** Of `lands`, the copies that can pay on turn 1: untapped, and able to be the first land (3.8) */
  readonly turnOne: number;
}

/** The lands of one class that cannot be the first land (3.8). */
export interface NotFirstLands {
  readonly blocker: FirstLandBlocker;
  /** Sorted, each once */
  readonly names: readonly string[];
}

/** The land sources of every colour asked for, and the lands no colour counts. */
export interface LandSources {
  /** In the order of `colours` */
  readonly colours: readonly ColourLandSources[];
  /** Lands whose colours depend on the opponents, sorted, each once */
  readonly notChecked: readonly string[];
  /** The deck's lands that cannot be the first land, by class; a class without one is absent */
  readonly notFirst: readonly NotFirstLands[];
}

/** A main-deck row and what Deck Lab's rules make of it, classified once per check. */
export interface ClassifiedRow {
  readonly row: DeckCard;
  readonly lab: LabCard;
}

/**
 * Classifies each row once, for every count that reads Deck Lab's facts.
 *
 * @example
 * classifyRows([forestRow]); // → [{ row: forestRow, lab: { kind: "land", … } }]
 *
 * @param library - the rows to classify
 */
export function classifyRows(
  library: readonly DeckCard[]
): readonly ClassifiedRow[] {
  return library.map((row) => ({ row, lab: classifyCard(row) }));
}

/** What the count reads. */
export interface LandSourcesInput {
  /**
   * The 99's main-deck rows, classified (`classifyRows`); the command zone, Considering and the
   * sideboard never count
   */
  readonly rows: readonly ClassifiedRow[];
  /** The commanders' colour identity, for a land of "your commander's color identity" */
  readonly identity: readonly PipColor[];
  /** The colours the deck's spells ask for */
  readonly colours: readonly PipColor[];
}

/** Deck Lab kinds that are one full land source. */
const FULL_LAND: ReadonlySet<LabKind> = new Set(["land", "tland", "fetch"]);

/** One land row, classified once, with its copies. */
interface LandRow {
  readonly name: string;
  readonly copies: number;
  readonly lab: LabCard;
  readonly blocker: FirstLandBlocker | null;
}

/**
 * The colours a card makes, given the commanders' identity: its own colours, the identity's
 * for "your commander's color identity" (CR 903.4), or all five for "any color".
 *
 * @example
 * coloursMadeBy(classifyCard(commandTowerRow), ["U", "G"]); // → ["U", "G"]
 *
 * @param lab - the card as Deck Lab classified it
 * @param identity - the commanders' colour identity, in WUBRG order
 */
export function coloursMadeBy(
  lab: LabCard,
  identity: readonly PipColor[]
): readonly PipColor[] {
  switch (lab.produces.kind) {
    case "colours":
      return lab.produces.colours;
    case "identity":
      return identity;
    case "any":
      return PIP_COLORS;
  }
}

/** One colour's count over the land rows. */
function countColour(
  colour: PipColor,
  rows: readonly LandRow[],
  identity: readonly PipColor[]
): ColourLandSources {
  const making = rows.filter((row) =>
    coloursMadeBy(row.lab, identity).includes(colour)
  );
  const tappedRows = making.filter((row) => row.lab.entersTapped);
  const copies = (list: readonly LandRow[]) =>
    list.reduce((sum, row) => sum + row.copies, 0);
  return {
    colour,
    lands: copies(making),
    tapped: copies(tappedRows),
    tappedNames: sortedUniqueNames(tappedRows.map((row) => row.name)),
    turnOne: copies(
      making.filter((row) => !row.lab.entersTapped && row.blocker === null)
    ),
  };
}

/** The lands that cannot be the first land, under their class, in the spec's order (3.8). */
function notFirstLands(lands: readonly LandRow[]): readonly NotFirstLands[] {
  return FIRST_LAND_BLOCKERS.flatMap((blocker) => {
    const ofClass = lands.filter((row) => row.blocker === blocker);
    if (ofClass.length === 0) return [];
    return [
      { blocker, names: sortedUniqueNames(ofClass.map((row) => row.name)) },
    ];
  });
}

/**
 * Counts each colour's full land sources and the tapped lands among them, and names the lands that
 * cannot be the first land.
 *
 * @example
 * countColourLandSources({ rows: classifyRows([tenForests, twoThornwoodFalls]), identity: ["U", "G"], colours: ["G"] });
 * // → { colours: [{ colour: "G", lands: 12, tapped: 2, tappedNames: ["Thornwood Falls"], turnOne: 10 }], notChecked: [], notFirst: [] }
 *
 * @param input - the 99's main-deck rows, the commanders' identity and the colours asked for
 * @returns one count per colour asked for, the lands counted in none, and those that cannot be first
 */
export function countColourLandSources(input: LandSourcesInput): LandSources {
  const lands = input.rows
    .filter(({ lab }) => FULL_LAND.has(lab.kind))
    .map(({ row, lab }) => ({
      name: row.name,
      copies: row.quantity,
      lab,
      blocker: firstLandBlockerOf(row),
    }));
  const counted = lands.filter((row) => !row.lab.dependsOnOpponents);
  return {
    colours: input.colours.map((colour) =>
      countColour(colour, counted, input.identity)
    ),
    notChecked: sortedUniqueNames(
      lands.filter((row) => row.lab.dependsOnOpponents).map((row) => row.name)
    ),
    notFirst: notFirstLands(lands),
  };
}

/** The land sources that count for a colour's driver (3.6, 3.8). */
export type DriverSources =
  | { readonly kind: "all"; readonly lands: number }
  | {
      readonly kind: "turn-one-only";
      readonly turnOne: number;
      readonly lands: number;
    };

/** The mana value at which a driver counts only what can pay on turn 1 [3] (3.6). */
const ONE_MANA = 1;

/**
 * The land sources that count for a colour's driver: every land, tapped ones from turn 2, except
 * for a one-mana driver, which counts only the lands that can pay on turn 1: untapped [3] (3.6) and
 * able to be the first land (3.8).
 *
 * @example
 * sourcesForDriver({ colour: "G", lands: 12, tapped: 2, tappedNames: ["Thornwood Falls"], turnOne: 10 }, 1);
 * // → { kind: "turn-one-only", turnOne: 10, lands: 12 }
 *
 * @param now - the colour's land sources from `countColourLandSources`
 * @param driverManaValue - the mana value of the spell that sets the colour's target
 */
export function sourcesForDriver(
  now: ColourLandSources,
  driverManaValue: number
): DriverSources {
  if (driverManaValue !== ONE_MANA) return { kind: "all", lands: now.lands };
  return { kind: "turn-one-only", turnOne: now.turnOne, lands: now.lands };
}
