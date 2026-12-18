/**
 * The Mana base check's model: the deck's land count against Karsten's 99-card formula, with the
 * deck's own numbers in it, the published reference lines beside it, and each colour's source
 * target with the spell that drives it (I-58 requirements 1.1, 2.1 to 2.4, 2.7 and 3.1 to 3.4).
 *
 * Context: deck analysis, mana base (I-58 slice 3). Pure and read-only: the same deck gives the
 * same check, nothing here changes the deck, and it computes no probability and no score. The
 * land count calls the one land definition (`land-shape.ts`). The cheap ramp and draw come from
 * Deck Lab's card rules (`deck-lab/classify-card.ts`), the classifier I-58 shares with I-31 rather
 * than writing a second one (requirement 11.1). The source targets come from
 * `colour-source-targets.ts`, each colour's land sources now from `colour-land-sources.ts`, and
 * what its partial sources (3.5) are counted from: the on-demand panel counts them with
 * `colour-partial-sources.ts`, which keeps that module out of the builder's first load. The numbers are Karsten's
 * (`mana-base-tables.ts`).
 * Not responsible for: Treasure makers (3.5; Deck Lab has no rule for them), turn-1 sources
 * (3.8), the average mana value, which the caller reads as `computeDeckStats` computes it, or the
 * words on screen (`components/deck/ManaBaseCheckPanel.tsx`).
 *
 * Sources, read through TCGplayer's content API on 2026-11-10, numbered as in the I-58 spec:
 * - [1] Frank Karsten, "What's an Optimal Mana Curve and Land/Ramp Count for Commander?",
 *   TCGplayer, 2022-07-15.
 * - [2] Frank Karsten, "How Many Lands Do You Need in Your Deck? An Updated Analysis",
 *   TCGplayer, 2022-07-29, updated 2025-02-13.
 * - [3] Frank Karsten, "How Many Sources Do You Need to Consistently Cast Your Spells? A 2022
 *   Update", TCGplayer, 2022-08-02, updated 2025-02-13.
 * - [4] The Command Zone #658, "Commander Deckbuilding Template for the New Era", 2025-02-18,
 *   as the bracket guide quotes its transcript.
 *
 * @module deck/mana-base-check
 */
import type { LabCard, LabKind } from "@/lib/deck-lab/types";

import {
  buildColourSourceTargets,
  type ColourSourceTargets,
} from "./colour-source-targets";
import {
  classifyRows,
  countColourLandSources,
  type ClassifiedRow,
  type LandSources,
} from "./colour-land-sources";
import type {
  PartialSourcesColour,
  PartialSourcesInput,
} from "./colour-partial-sources";
import type { DeckFormat } from "./formats";
import { landShapeOf, type LandShape } from "./land-shape";
import {
  landCountTarget,
  ruleOfThumbLands,
  type LandCountTarget,
  type RuleOfThumbInputs,
  type RuleOfThumbLands,
} from "./mana-base-tables";
import { PIP_COLORS, type PipColor } from "./mana-alignment";
import { sortedUniqueNames } from "./sorted-unique-names";
import type { Deck, DeckCard } from "./types";

/** The Command Zone's land count in its 2025 deckbuilding template [4]. */
export const COMMAND_ZONE_LANDS = 38;

/**
 * A source the check cites: [1] the rule of thumb, [2] the land count, [3] the coloured sources,
 * [4] the template.
 */
export type ManaBaseSource =
  "ruleOfThumb" | "landCount" | "sourceCounts" | "commandZone";

/** Where each figure of the check comes from: the I-58 spec's Sources [1] to [4]. */
export const MANA_BASE_SOURCE_URLS: Readonly<Record<ManaBaseSource, string>> = {
  ruleOfThumb:
    "https://www.tcgplayer.com/content/article/What-s-an-Optimal-Mana-Curve-and-Land-Ramp-Count-for-Commander/e22caad1-b04b-4f8a-951b-a41e9f08da14/",
  landCount:
    "https://www.tcgplayer.com/content/article/How-Many-Lands-Do-You-Need-in-Your-Deck-An-Updated-Analysis/cd1c1a24-d439-4a8e-b369-b936edb0b38a/",
  sourceCounts:
    "https://www.tcgplayer.com/content/article/How-Many-Sources-Do-You-Need-to-Consistently-Cast-Your-Spells-A-2022-Update/dc23a7d2-0a16-4c0b-ad36-586fcca03ad8/",
  commandZone:
    "https://edhrec.com/articles/the-command-zone-commander-deckbuilding-template-for-the-new-era-the-command-zone-658-mtg-edh-magic-gathering",
};

/** Karsten's "cheap": a mana value of 2 or less [2]. */
const CHEAP_MAX_MANA_VALUE = 2;

/** A reference further than this from the formula's target is called out (requirement 2.3). */
const NOTABLE_GAP_LANDS = 2;

/** The bracket Karsten's model does not cover: "My model won't be useful for cEDH" [1]. */
const CEDH_BRACKET = 5;

/** Deck Lab kinds that add mana, search for lands or draw cards: Karsten's ramp and draw [2]. */
const RAMP_OR_DRAW: ReadonlySet<LabKind> = new Set([
  "rock",
  "dork",
  "lramp",
  "draw",
  "engine",
]);

/** Deck Lab kinds the rule of thumb cuts a land for, besides rocks: cantrips and dorks [1]. */
const CANTRIP_OR_DORK: ReadonlySet<LabKind> = new Set(["draw", "dork"]);

/** The mana rock the rule of thumb's 42 lands already assume [1]. */
const SOL_RING = "Sol Ring";

/** What the check reads. */
export interface ManaBaseCheckInput {
  /**
   * The deck: its format, its target bracket, its rows, which never hold the command zone, and
   * its commanders, whose costs are candidate drivers (requirement 3.3)
   */
  readonly deck: Pick<
    Deck,
    "format" | "targetBracket" | "cards" | "commander" | "partner"
  >;
  /**
   * The average mana value of the 99's nonland cards, commander excluded, as `computeDeckStats`
   * computes it (`averageManaValue`), so the check and the Stats panel show one average
   */
  readonly averageManaValue: number;
}

/** One card the deck holds as a spell that can be a land, with its copies and weight. */
export interface SpellThatCanBeALandLine {
  readonly name: string;
  readonly copies: number;
  readonly landShare: number;
  readonly rarity: Extract<
    LandShape,
    { kind: "spell-that-can-be-a-land" }
  >["rarity"];
}

/** The 99's lands by the one land definition. */
export interface LandCount {
  /** Copies of full lands */
  readonly lands: number;
  /** The spells that can be lands, by name */
  readonly spellsThatCanBeLands: readonly SpellThatCanBeALandLine[];
  /** Full lands plus each spell that can be a land at its weight, to hundredths */
  readonly total: number;
}

/** Karsten's cheap card draw and mana ramp in the 99, as Deck Lab's rules find them [2]. */
export interface CheapRampAndDraw {
  readonly count: number;
  /** The cards counted, each once, so the player can check the classification */
  readonly names: readonly string[];
}

/** The formula with the deck's numbers in it (requirement 2.1). */
export interface FormulaLine {
  readonly averageManaValue: number;
  readonly cheapRampAndDraw: CheapRampAndDraw;
  readonly target: LandCountTarget;
}

/**
 * A published land count beside the formula (requirement 2.3), and whether it lies more than two
 * lands from the formula's target, which the screen says instead of choosing.
 */
export type LandReference =
  | {
      readonly source: "karsten-rule-of-thumb";
      readonly inputs: RuleOfThumbInputs;
      readonly lands: RuleOfThumbLands;
      readonly differsFromFormula: boolean;
    }
  | {
      readonly source: "command-zone-template";
      readonly lands: number;
      readonly differsFromFormula: boolean;
    };

/** The check of a Commander deck. */
export interface CommanderManaBaseCheck {
  readonly kind: "commander";
  readonly landCount: LandCount;
  readonly formula: FormulaLine;
  readonly references: readonly LandReference[];
  /** True at Bracket 5, where Karsten says his model "won't be useful for cEDH" [1] */
  readonly cedhCaveat: boolean;
  /** Each colour's source target and its driver, and the costs the table cannot place (3.1–3.4) */
  readonly sourceTargets: ColourSourceTargets;
  /** Each target colour's full land sources now and the tapped lands among them (3.5, 3.6) */
  readonly landSources: LandSources;
  /**
   * What each target colour's partial sources are counted from (3.5). The on-demand panel counts
   * them with `countColourPartialSources`, so that count stays out of the builder's first load.
   */
  readonly partialSourcesInput: PartialSourcesInput;
}

/** The Mana base check, or `not-modelled` for a format Karsten's numbers do not cover (1.1). */
export type ManaBaseCheck =
  | { readonly kind: "not-modelled"; readonly format: DeckFormat }
  | CommanderManaBaseCheck;

/** Rounds to hundredths, the precision of Karsten's coefficients. */
function toHundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Copies held in the given rows. */
function copiesOf(rows: readonly ClassifiedRow[]): number {
  return rows.reduce((sum, { row }) => sum + row.quantity, 0);
}

/** Whether a card costs Karsten's "cheap" mana value or less [2]. */
function isCheap(lab: LabCard): boolean {
  return lab.cost <= CHEAP_MAX_MANA_VALUE;
}

/**
 * The 99's land count. A card in two rows (two printings) is one line with its copies added.
 *
 * @param library - the main-deck rows
 */
function countLands(library: readonly DeckCard[]): LandCount {
  let lands = 0;
  const lines = new Map<string, SpellThatCanBeALandLine>();
  for (const row of library) {
    const shape = landShapeOf(row);
    if (shape.kind === "land") lands += row.quantity;
    if (shape.kind !== "spell-that-can-be-a-land") continue;
    const copies = (lines.get(row.name)?.copies ?? 0) + row.quantity;
    const { landShare, rarity } = shape;
    lines.set(row.name, { name: row.name, copies, landShare, rarity });
  }
  const spellsThatCanBeLands = sortedUniqueNames(lines.keys()).flatMap(
    (name) => lines.get(name) ?? []
  );
  const total = spellsThatCanBeLands.reduce(
    (sum, line) => sum + line.copies * line.landShare,
    lands
  );
  return { lands, spellsThatCanBeLands, total: toHundredths(total) };
}

/**
 * Cards of mana value 2 or less that add mana, search for lands or draw cards: Karsten's "cheap
 * card draw or mana ramp" [2].
 */
function cheapRampAndDrawIn(rows: readonly ClassifiedRow[]): CheapRampAndDraw {
  const counted = rows.filter(
    ({ lab }) => RAMP_OR_DRAW.has(lab.kind) && isCheap(lab)
  );
  return {
    count: copiesOf(counted),
    names: sortedUniqueNames(counted.map(({ row }) => row.name)),
  };
}

/** The rule of thumb's inputs: mana rocks besides Sol Ring, and cheap cantrips and dorks [1]. */
function ruleOfThumbInputsOf(
  rows: readonly ClassifiedRow[]
): RuleOfThumbInputs {
  return {
    additionalManaRocks: copiesOf(
      rows.filter(
        ({ row, lab }) => lab.kind === "rock" && row.name !== SOL_RING
      )
    ),
    cheapCantripsAndDorks: copiesOf(
      rows.filter(({ lab }) => CANTRIP_OR_DORK.has(lab.kind) && isCheap(lab))
    ),
  };
}

/**
 * Whether a range of lands lies more than two lands from the formula's target. A formula with no
 * answer is compared with nothing.
 */
function differsFrom(
  target: LandCountTarget,
  range: { readonly fewest: number; readonly most: number }
): boolean {
  if (target.kind === "unknown") return false;
  const gap = Math.max(range.fewest - target.lands, target.lands - range.most);
  return toHundredths(gap) > NOTABLE_GAP_LANDS;
}

/** The reference lines: Karsten's rule of thumb [1], then The Command Zone's 38 [4]. */
function referencesFor(
  target: LandCountTarget,
  inputs: RuleOfThumbInputs
): readonly LandReference[] {
  const lands = ruleOfThumbLands(inputs);
  return [
    {
      source: "karsten-rule-of-thumb",
      inputs,
      lands,
      differsFromFormula: lands.kind === "known" && differsFrom(target, lands),
    },
    {
      source: "command-zone-template",
      lands: COMMAND_ZONE_LANDS,
      differsFromFormula: differsFrom(target, {
        fewest: COMMAND_ZONE_LANDS,
        most: COMMAND_ZONE_LANDS,
      }),
    },
  ];
}

/** The commanders' colour identity (CR 903.4), in WUBRG order. */
function identityOf(commanders: readonly DeckCard[]): readonly PipColor[] {
  const identity = new Set(commanders.flatMap((card) => card.colorIdentity));
  return PIP_COLORS.filter((colour) => identity.has(colour));
}

/**
 * The Mana base check of a deck: its land count, Karsten's formula with its numbers, the
 * reference lines and each colour's source target, or `not-modelled` outside Commander. Its land
 * figures read the 99 only: the command zone starts outside the library (CR 903.6), and
 * Considering and the sideboard are not in the deck (CR 100.4). The source targets also read the
 * commander and partner, whose costs are always candidate drivers (requirement 3.3).
 *
 * @example
 * buildManaBaseCheck({ deck, averageManaValue: 3.1 });
 * // → { kind: "commander", landCount: { lands: 34, …, total: 34.38 },
 * //     formula: { …, target: { kind: "known", lands: 39.44 } }, references: […], cedhCaveat: false,
 * //     sourceTargets: { colours: [{ colour: "G", target: { sources: 19, … } }], notPlaced: [] } }
 *
 * @param input - the deck and its average mana value
 * @returns the check, or `not-modelled` with the deck's format
 */
export function buildManaBaseCheck(input: ManaBaseCheckInput): ManaBaseCheck {
  const { deck, averageManaValue } = input;
  if (deck.format !== "commander") {
    return { kind: "not-modelled", format: deck.format };
  }
  const library = deck.cards.filter((card) => card.zone === "main");
  const commanders = [deck.commander, deck.partner].flatMap(
    (card) => card ?? []
  );
  const sourceTargets = buildColourSourceTargets({ commanders, library });
  const classified = classifyRows(library);
  const cheapRampAndDraw = cheapRampAndDrawIn(classified);
  const identity = identityOf(commanders);
  const landSources = countColourLandSources({
    rows: classified,
    identity,
    colours: sourceTargets.colours.map((line) => line.colour),
  });
  const target = landCountTarget({
    averageManaValue,
    cheapRampAndDraw: cheapRampAndDraw.count,
  });
  return {
    kind: "commander",
    landCount: countLands(library),
    formula: { averageManaValue, cheapRampAndDraw, target },
    references: referencesFor(target, ruleOfThumbInputsOf(classified)),
    cedhCaveat: deck.targetBracket === CEDH_BRACKET,
    sourceTargets,
    landSources,
    partialSourcesInput: {
      rows: classified,
      identity,
      colours: partialColoursOf(sourceTargets, landSources),
    },
  };
}

/** Each target colour's land sources beside its driver's mana value, paired by colour. */
function partialColoursOf(
  sourceTargets: ColourSourceTargets,
  landSources: LandSources
): readonly PartialSourcesColour[] {
  const landsByColour = new Map(
    landSources.colours.map((lands) => [lands.colour, lands])
  );
  return sourceTargets.colours.flatMap((line) => {
    const lands = landsByColour.get(line.colour);
    return lands ? [{ lands, driverManaValue: line.target.manaValue }] : [];
  });
}
