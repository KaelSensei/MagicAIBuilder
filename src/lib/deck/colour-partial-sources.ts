/**
 * Each colour's partial sources in a Commander deck, at Karsten's published weights, one line per
 * kind, and each colour's sources now: its land sources plus those partial sources (I-58
 * requirement 3.5, with 3.6's one-mana driver and 3.9's `notChecked`).
 *
 * Context: deck analysis, mana base (I-58 slice 3). Pure and read-only. What a card is and what it
 * makes are Deck Lab's facts (`deck-lab/classify-card.ts`, requirement 11.1: one classifier); the
 * weights are `KARSTEN_PARTIAL_SOURCES` and `mdfcWeights` (`mana-base-tables.ts`); the land
 * sources are `colour-land-sources.ts`, which this module adds to and never counts again.
 * Not responsible for: Treasure makers, which Deck Lab has no rule for yet, so they count in no
 * colour; fetch lands, which `colour-land-sources.ts` already counts as one full land source
 * each, Karsten's weight; Exotic Orchard, which that module flags; a rock or dork whose colours
 * depend on the opponents and that is no partial row here (a rock of mana value other than 2),
 * which is neither counted nor flagged; or the
 * words on screen (`components/deck/ManaBasePartialSources.tsx`).
 *
 * The rules, from Karsten's article [3]:
 * - **Signet.** A two-mana artifact that makes coloured mana (Deck Lab's `mana-rock` or
 *   `filter-rock` at mana value 2): 0.75 of a source of each colour it makes, for spells of mana
 *   value 3 or more only. This reading of "Signet" is an assumption the owner confirms.
 * - **Dork.** A creature that taps for mana (`mana-creature`): 0.5 for any spell, except a
 *   one-mana driver, since a creature cast on turn 1 cannot tap that turn (CR 302.6).
 * - **Two-mana land ramp.** A spell of mana value 2 that puts a land onto the battlefield
 *   (`land-search-ramp`): 0.75, for spells of mana value 3 or more only.
 * - **A spell that can be a land.** A modal double-faced card with a land back (`mdfc-land-back`,
 *   2.7): Karsten's "0.8 source", or a full source when mythic (`mdfcWeights`). Toward a one-mana
 *   driver only the copies whose land enters untapped count, as for lands (3.6).
 * - **Depends on opponents.** A rock or dork whose colours an opponent's lands decide, such as
 *   Fellwar Stone, counts in no colour and is named (3.5, 3.9).
 *
 * Source [3]: Frank Karsten, "How Many Sources Do You Need to Consistently Cast Your Spells? A
 * 2022 Update", TCGplayer, 2022-08-02, updated 2025-02-13, read 2026-11-10 (the URL is
 * `MANA_BASE_SOURCE_URLS.sourceCounts`).
 *
 * @module deck/colour-partial-sources
 */
import type { LabCard } from "@/lib/deck-lab/types";

import type { ClassifiedRow } from "./classified-rows";
import {
  coloursMadeBy,
  sourcesForDriver,
  type ColourLandSources,
} from "./colour-land-sources";
import { landShapeOf } from "./land-shape";
import type { PipColor } from "./mana-alignment";
import {
  KARSTEN_PARTIAL_SOURCES,
  mdfcWeights,
  type PartialSource,
} from "./mana-base-tables";
import { sortedUniqueNames } from "./sorted-unique-names";
import type { DeckCard } from "./types";

/** A partial-source kind this check finds, in the order the lines are shown. */
export const PARTIAL_LINE_KINDS = [
  "signet",
  "manaDork",
  "twoManaLandRamp",
  "spellThatCanBeALand",
] as const;

/** One of {@link PARTIAL_LINE_KINDS}. */
export type PartialLineKind = (typeof PARTIAL_LINE_KINDS)[number];

/** Whether a line counts for the colour's driver, and why not when it does not. */
export type PartialLineStatus =
  | { readonly kind: "counted"; readonly sources: number }
  | {
      /** For a one-mana driver, only the copies that enter untapped count (3.6) */
      readonly kind: "untapped-only";
      readonly untapped: number;
      readonly sources: number;
    }
  | {
      readonly kind: "not-counted";
      /** `mana-value-3-or-more`: Karsten counts it for such spells only; `one-mana-driver`: 3.6 */
      readonly reason: "mana-value-3-or-more" | "one-mana-driver";
    };

/** One kind of partial source in one colour: its copies, its weight and the cards. */
export interface PartialSourceLine {
  readonly kind: PartialLineKind;
  readonly copies: number;
  /** Share of a source each copy is worth [3] */
  readonly weight: number;
  /** The cards, sorted, each once */
  readonly names: readonly string[];
  readonly status: PartialLineStatus;
}

/** One colour's partial-source lines and its sources now. */
export interface ColourPartialSources {
  readonly colour: PipColor;
  /** One line per kind present, in the order of {@link PARTIAL_LINE_KINDS} */
  readonly lines: readonly PartialSourceLine[];
  /** The land sources that count for the driver plus the counted partial sources, to hundredths */
  readonly total: number;
}

/** Every target colour's partial sources, and the cards no colour counts. */
export interface PartialSources {
  /** In the order of the land sources given */
  readonly colours: readonly ColourPartialSources[];
  /** Rocks and dorks whose colours depend on the opponents, sorted, each once (3.9) */
  readonly notChecked: readonly string[];
}

/** One target colour: its land sources and its driver's mana value. */
export interface PartialSourcesColour {
  readonly lands: ColourLandSources;
  readonly driverManaValue: number;
}

/**
 * What the count reads. `countColourSourcesNow` builds it, in the on-demand Mana base check
 * panel, so this module stays out of the builder's first load.
 */
export interface PartialSourcesInput {
  /** The 99's main-deck rows, classified once by the check (`classifyRows`) */
  readonly rows: readonly ClassifiedRow[];
  /** The commanders' colour identity, for a card that makes "your commander's color identity" */
  readonly identity: readonly PipColor[];
  readonly colours: readonly PartialSourcesColour[];
}

/** The mana value of a Signet and of Karsten's two-mana land ramp. */
const TWO_MANA = 2;

/** Karsten's threshold for `mana-value-3-or-more` [3]. */
const THREE_MANA = 3;

/** The driver mana value that counts sources payable on turn 1 only (3.6). */
const ONE_MANA = 1;

/** A row read as a partial source. */
interface PartialRow {
  readonly kind: PartialLineKind;
  readonly name: string;
  readonly copies: number;
  readonly weight: number;
  readonly lab: LabCard;
}

/** Rounds to hundredths, the precision of the weights. */
function toHundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The Signet, dork or land ramp kind of a Deck Lab card, if it is one. */
function spellKindOf(
  lab: LabCard
): Exclude<PartialLineKind, "spellThatCanBeALand"> | undefined {
  switch (lab.ruleId) {
    case "mana-creature":
      return "manaDork";
    case "mana-rock":
    case "filter-rock":
      return lab.cost === TWO_MANA ? "signet" : undefined;
    case "land-search-ramp":
      return lab.cost === TWO_MANA ? "twoManaLandRamp" : undefined;
    default:
      return undefined;
  }
}

/** A row as a partial source, or `undefined` when Karsten gives it no partial weight. */
function partialRowOf(row: DeckCard, lab: LabCard): PartialRow | undefined {
  const base = { name: row.name, copies: row.quantity, lab };
  const shape = landShapeOf(row);
  if (shape.kind === "spell-that-can-be-a-land") {
    // 2.7: the one land definition decides; an unknown rarity takes the non-mythic weight
    const rarity = shape.rarity === "mythic" ? "mythic" : "non-mythic";
    const { source } = mdfcWeights(rarity);
    return { ...base, kind: "spellThatCanBeALand", weight: source };
  }
  const kind = spellKindOf(lab);
  if (kind === undefined) return undefined;
  return { ...base, kind, weight: KARSTEN_PARTIAL_SOURCES[kind].weight };
}

/** The weight rule of a kind: Karsten's table, or the land's own for a spell that can be a land. */
function ruleOf(kind: PartialLineKind): Pick<PartialSource, "countsFor"> {
  return kind === "spellThatCanBeALand"
    ? { countsFor: "any-spell" }
    : KARSTEN_PARTIAL_SOURCES[kind];
}

/**
 * Whether rows of a kind count for a driver: Karsten's `countsFor` [3], then 3.6's one-mana
 * driver, which no dork and no tapped card can pay on turn 1.
 */
function statusOf(
  {
    kind,
    rows,
    copies,
    weight,
  }: Pick<PartialSourceLine, "kind" | "copies" | "weight"> & {
    readonly rows: readonly PartialRow[];
  },
  driverManaValue: number
): PartialLineStatus {
  const { countsFor } = ruleOf(kind);
  if (countsFor === "mana-value-3-or-more" && driverManaValue < THREE_MANA)
    return { kind: "not-counted", reason: "mana-value-3-or-more" };
  if (driverManaValue !== ONE_MANA)
    return { kind: "counted", sources: toHundredths(copies * weight) };
  // A dork cannot tap the turn it is cast (CR 302.6); a tapped copy cannot pay on turn 1 (3.6)
  const untapped = kind === "manaDork" ? 0 : copiesOf(rows.filter(isUntapped));
  if (untapped === 0) return { kind: "not-counted", reason: "one-mana-driver" };
  const sources = toHundredths(untapped * weight);
  return untapped === copies
    ? { kind: "counted", sources }
    : { kind: "untapped-only", untapped, sources };
}

/** Whether a row enters untapped, so that it can pay on turn 1. */
function isUntapped({ lab }: PartialRow): boolean {
  return !lab.entersTapped;
}

/** The copies of the rows. */
function copiesOf(rows: readonly PartialRow[]): number {
  return rows.reduce((sum, row) => sum + row.copies, 0);
}

/** The sources a line adds to its colour: none when it does not count. */
function sourcesOf(status: PartialLineStatus): number {
  return status.kind === "not-counted" ? 0 : status.sources;
}

/** One colour's lines and total. */
function countColour(
  target: PartialSourcesColour,
  rows: readonly PartialRow[],
  identity: readonly PipColor[]
): ColourPartialSources {
  const { colour } = target.lands;
  const making = rows.filter((row) =>
    coloursMadeBy(row.lab, identity).includes(colour)
  );
  const lines = PARTIAL_LINE_KINDS.flatMap((kind): PartialSourceLine[] => {
    const ofKind = making.filter((row) => row.kind === kind);
    const [first] = ofKind;
    if (first === undefined) return [];
    const copies = copiesOf(ofKind);
    // Every row of a kind shares one weight today: deck rows store no rarity yet, so every spell
    // that can be a land takes the non-mythic weight (`land-shape.ts`, 2.7)
    const { weight } = first;
    return [
      {
        kind,
        copies,
        weight,
        names: sortedUniqueNames(ofKind.map((row) => row.name)),
        status: statusOf(
          { kind, rows: ofKind, copies, weight },
          target.driverManaValue
        ),
      },
    ];
  });
  const driverLands = sourcesForDriver(target.lands, target.driverManaValue);
  const lands =
    driverLands.kind === "all" ? driverLands.lands : driverLands.turnOne;
  const partial = lines.reduce((sum, line) => sum + sourcesOf(line.status), 0);
  return { colour, lines, total: toHundredths(lands + partial) };
}

/**
 * Counts each target colour's partial sources, one line per kind, and its sources now.
 *
 * @example
 * countColourPartialSources({ rows: classifyRows(library), identity: ["G"], colours: [{ lands: greenLands, driverManaValue: 3 }] });
 * // → { colours: [{ colour: "G", lines: [{ kind: "signet", copies: 1, weight: 0.75, … }], total: 34.75 }], notChecked: [] }
 *
 * @param input - the 99's classified main-deck rows, the identity, and each colour's land sources and driver
 * @returns one count per colour given, and the cards counted in none
 */
export function countColourPartialSources(
  input: PartialSourcesInput
): PartialSources {
  const rows = input.rows.flatMap(({ row, lab }) => {
    const partial = partialRowOf(row, lab);
    return partial ? [partial] : [];
  });
  const counted = rows.filter((row) => !row.lab.dependsOnOpponents);
  return {
    colours: input.colours.map((target) =>
      countColour(target, counted, input.identity)
    ),
    notChecked: sortedUniqueNames(
      rows.filter((row) => row.lab.dependsOnOpponents).map((row) => row.name)
    ),
  };
}
