/**
 * The basic lands that fill a deck's land slots, split by what each colour needs (I-76 requirement
 * 6.2, until the mana base proposal of I-58 slice 6 replaces it).
 *
 * Deck building, pure: the same deck gives the same split, whatever the order of its rows. Adding
 * one colour's share and asking again gives the others the rest of theirs.
 *
 * The rule:
 * - **Which basics.** Those of the command zone's colours, both commanders together (CR 903.4,
 *   702.124c, 903.5d), and for a rulebreaker that admits any basic land (CR 903.5e) those its cards
 *   ask for. Wastes for a command zone without colour. No copy limit applies to a basic land (CR
 *   903.5b), so one name may fill every slot.
 * - **One basic at a time, to the colour that lacks the largest share of its aim:** (aim − sources)
 *   / aim, the basics already given counted as sources. The aim is the Mana base check's source
 *   target, or an estimate for costs that check gives no number (`basic-land-needs.ts`). Ties go in
 *   WUBRG order.
 * - **With no colour short, by demand:** to the colour with the most cards for each source past its
 *   aim, the next one included. Ties again in WUBRG order.
 * - **A colour no card asks for gets none,** and is named with that reason.
 * - **While only the command zone asks for a colour,** the cards to come are unknown: each basic
 *   goes to the colour with the fewest land sources, and no figure is given.
 *
 * Not responsible for: how many slots are kept for lands (`propose-completion.ts`), nonbasic lands,
 * snow basics, or the partial sources of rocks and dorks, which the Mana base check shows apart.
 *
 * @module deck/basic-land-split
 */
import {
  BASIC_LAND_FOR,
  COLORLESS_BASIC_LAND,
  type BasicLandName,
} from "./basic-land-names";
import {
  colourNeedsOf,
  type ColourNeed,
  type ColourNeedBasis,
} from "./basic-land-needs";
import type { PipColor } from "./mana-alignment";
import type { Deck } from "./types";

/** A number of one basic land. */
export interface BasicLandCount {
  readonly name: BasicLandName;
  readonly count: number;
}

/** What a colour's number follows: Karsten's sources for its most demanding spell, or no target. */
type BasisFigure =
  | { readonly basis: "target"; readonly target: number }
  | {
      readonly basis: Exclude<ColourNeedBasis, "target">;
      readonly target: null;
    };

/** One colour's basics, and the figures that decide their number. */
export type ColourBasics = BasicLandCount & ColourFigures & BasisFigure;

/** The figures every colour has, whatever its number follows. */
interface ColourFigures {
  readonly colour: PipColor;
  /** The deck's land sources of the colour before these basics. */
  readonly sources: number;
  /** True when a one-mana spell sets the target, so `sources` is the lands that can pay on turn 1. */
  readonly turnOneOnly: boolean;
}

/** The basics of every colour of the deck, zeros included, and the rule that split them. */
export type BasicLandSplit =
  | {
      readonly split: "bySourceTargets";
      readonly basics: readonly ColourBasics[];
    }
  | {
      /** `evenly`: only the command zone asks for a colour so far. */
      readonly split: "evenly" | "colourless";
      readonly basics: readonly BasicLandCount[];
    };

/**
 * Splits the land slots of a deck between its basic lands.
 *
 * @param deck - the deck the lands are for, with the cards proposed for it; its Considering and
 *   sideboard rows are not read
 * @param landSlots - how many lands to give, 0 or more
 * @returns as many basics as `landSlots`, in WUBRG order
 */
export function splitBasicLands(deck: Deck, landSlots: number): BasicLandSplit {
  const { colours, libraryAsks } = colourNeedsOf(deck);
  if (colours.length === 0) {
    return {
      split: "colourless",
      basics: [{ name: COLORLESS_BASIC_LAND, count: landSlots }],
    };
  }
  const isEachAsked = colours.every(({ basis }) => basis !== "notAsked");
  if (!libraryAsks && !isEachAsked) {
    const fewestLands = ({ need, count }: Dealt) => -(need.lands + count);
    return {
      split: "evenly",
      basics: deal(colours, landSlots, fewestLands).map(countOf),
    };
  }
  return {
    split: "bySourceTargets",
    basics: deal(colours, landSlots, urgencyOf).map(withFigures),
  };
}

/** A colour while the basics are dealt. */
interface Dealt {
  readonly need: ColourNeed;
  readonly count: number;
}

/** The slots dealt one at a time, each to the colour with the highest score, the first on a tie. */
function deal(
  needs: readonly ColourNeed[],
  landSlots: number,
  scoreOf: (dealt: Dealt) => number
): readonly Dealt[] {
  let tally = needs.map((need): Dealt => ({ need, count: 0 }));
  for (let basic = 0; basic < landSlots; basic += 1) {
    const next = tally.toSorted((a, b) => scoreOf(b) - scoreOf(a))[0];
    tally = tally.map((dealt) =>
      dealt === next ? { ...dealt, count: dealt.count + 1 } : dealt
    );
  }
  return tally;
}

/**
 * How much a colour needs the next basic. A short colour scores above 1, by the share of its aim it
 * lacks; any other scores 1 at most, by its cards for each source past the aim.
 */
function urgencyOf({ need: { aim, sources, spells }, count }: Dealt): number {
  const missing = aim - sources - count;
  if (missing > 0) return 1 + missing / aim;
  const pastAimWithNext = 1 - missing;
  return spells / pastAimWithNext / MOST_CARDS;
}

/** More cards than a deck holds (CR 903.5a), so a demand score stays under 1. */
const MOST_CARDS = 100;

function countOf({ need: { colour }, count }: Dealt): BasicLandCount {
  return { name: BASIC_LAND_FOR[colour], count };
}

function withFigures(dealt: Dealt): ColourBasics {
  const { colour, basis, aim, sources, turnOneOnly } = dealt.need;
  const figure: BasisFigure =
    basis === "target" ? { basis, target: aim } : { basis, target: null };
  return { colour, ...countOf(dealt), ...figure, sources, turnOneOnly };
}
