/**
 * The basic lands that fill a deck's land slots, split by each colour's source target (I-76
 * requirement 6.2, until the mana base proposal of I-58 slice 6 replaces it).
 *
 * Deck building, pure: the same deck gives the same split, whatever the order of its rows. The
 * targets are Karsten's (`colour-source-targets.ts`) and the sources are the deck's land sources
 * (`colour-land-sources.ts`), both as the Mana base check reads them, so the two screens agree.
 *
 * The rule:
 * - **Which basics.** Those of the command zone's colours only, both commanders together (CR 903.4,
 *   702.124c, 903.5d); Wastes for a command zone without colour. No copy limit applies to a basic
 *   land (CR 903.5b), so one name may fill every slot.
 * - **One basic at a time, to the largest relative shortfall:** (target − sources) / target, the
 *   basics already given counted as sources. Ties go in WUBRG order. A colour whose target is set by
 *   a one-mana spell counts only the lands that can pay on turn 1 (`sourcesForDriver`, I-58 3.6).
 * - **With no shortfall left, by demand:** each further basic goes to the colour with the most
 *   spells per basic given in this step, that basic included. Ties again in WUBRG order.
 * - **A colour no spell sets a target for gets none,** and is named with no target.
 * - **No answer from the targets, an even split:** when no colour has a target, or when a colour is
 *   asked for only by costs the table cannot place (an X cost, an unknown symbol, five pips or
 *   more). The slots are then dealt in turn, in WUBRG order, and no figure is given. A hybrid or
 *   Phyrexian pip asks for no single colour (CR 107.4e, 107.4f), so it never causes this alone.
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
import { classifyRows } from "./classified-rows";
import {
  countColourLandSources,
  sourcesForDriver,
  type ColourLandSources,
} from "./colour-land-sources";
import {
  buildColourSourceTargets,
  type ColourSourceTargets,
} from "./colour-source-targets";
import { readCostDemand } from "./cost-demand";
import type { PipColor } from "./mana-alignment";
import { identityOf } from "./mana-base-check";
import type { Deck } from "./types";

/** A number of one basic land. */
export interface BasicLandCount {
  readonly name: BasicLandName;
  readonly count: number;
}

/** One colour's basics, and the figures that decide their number. */
export interface ColourBasics extends BasicLandCount {
  readonly colour: PipColor;
  /** Karsten's sources for the colour's most demanding spell; null when no spell sets a target. */
  readonly target: number | null;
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
      /** `evenly`: the source targets have no answer for this deck. */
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
  const commanders = [deck.commander, deck.partner].flatMap(
    (card) => card ?? []
  );
  const library = deck.cards.filter(({ zone }) => zone === "main");
  const identity = identityOf(commanders);
  if (identity.length === 0) {
    return {
      split: "colourless",
      basics: [{ name: COLORLESS_BASIC_LAND, count: landSlots }],
    };
  }
  const targets = buildColourSourceTargets({ commanders, library });
  if (!answersFor(identity, targets)) {
    return { split: "evenly", basics: dealtEvenly(identity, landSlots) };
  }
  const { colours: lands } = countColourLandSources({
    rows: classifyRows(library),
    identity,
    colours: identity,
  });
  const needs = lands.map((now) => needOf(now, targets));
  return { split: "bySourceTargets", basics: dealtByNeed(needs, landSlots) };
}

/** One colour before any basic is dealt: its figures and how many cards ask for it. */
interface ColourNeed extends Omit<ColourBasics, "count"> {
  readonly spells: number;
}

/** A colour while the basics are dealt. */
interface Dealt {
  readonly need: ColourNeed;
  count: number;
  /** Basics given when no colour was short any more. */
  beyondTargets: number;
}

/**
 * Whether the targets can split the slots: at least one colour of the identity has a target, and
 * none is asked for only by costs the table cannot place.
 */
function answersFor(
  identity: readonly PipColor[],
  { colours, notPlaced }: ColourSourceTargets
): boolean {
  const withTarget = new Set(colours.map(({ colour }) => colour));
  const asked = new Set(
    notPlaced.flatMap(({ cost }) => [...readCostDemand(cost).pips.keys()])
  );
  return (
    identity.some((colour) => withTarget.has(colour)) &&
    identity.every((colour) => withTarget.has(colour) || !asked.has(colour))
  );
}

function needOf(
  now: ColourLandSources,
  { colours }: ColourSourceTargets
): ColourNeed {
  const { colour, lands } = now;
  const name = BASIC_LAND_FOR[colour];
  const demand = colours.find((line) => line.colour === colour);
  if (demand === undefined) {
    const noTarget = { target: null, turnOneOnly: false, spells: 0 };
    return { colour, name, sources: lands, ...noTarget };
  }
  const counted = sourcesForDriver(now, demand.target.manaValue);
  const turnOneOnly = counted.kind === "turn-one-only";
  return {
    colour,
    name,
    target: demand.target.sources,
    sources: turnOneOnly ? counted.turnOne : counted.lands,
    turnOneOnly,
    spells: demand.spells,
  };
}

/** The slots dealt in turn: the first colours take the rest of the division. */
function dealtEvenly(
  identity: readonly PipColor[],
  landSlots: number
): readonly BasicLandCount[] {
  const each = Math.floor(landSlots / identity.length);
  const rest = landSlots % identity.length;
  return identity.map((colour, index) => ({
    name: BASIC_LAND_FOR[colour],
    count: each + (index < rest ? 1 : 0),
  }));
}

/** The basics dealt one at a time: to the colour shortest of its target, then by demand. */
function dealtByNeed(
  needs: readonly ColourNeed[],
  landSlots: number
): readonly ColourBasics[] {
  const tally = needs.map((need): Dealt => ({
    need,
    count: 0,
    beyondTargets: 0,
  }));
  for (let basic = 0; basic < landSlots; basic += 1) {
    const isShort = tally.some((dealt) => shortfallOf(dealt) > 0);
    const next = firstHighest(tally, isShort ? shortfallOf : demandOf);
    if (next === undefined) break;
    next.count += 1;
    if (!isShort) next.beyondTargets += 1;
  }
  return tally.map(({ need: { spells: _, ...figures }, count }) => ({
    ...figures,
    count,
  }));
}

/** The share of its target a colour lacks; 0 or less once it is reached. */
function shortfallOf({ need: { target, sources }, count }: Dealt): number {
  return target === null ? 0 : (target - sources - count) / target;
}

/** The colour's spells for each basic given beyond the targets, the next one included. */
function demandOf({ need: { spells }, beyondTargets }: Dealt): number {
  return spells / (beyondTargets + 1);
}

/** The item with the highest score, the first of them on a tie. */
function firstHighest<Item>(
  items: readonly Item[],
  scoreOf: (item: Item) => number
): Item | undefined {
  return items.toSorted((a, b) => scoreOf(b) - scoreOf(a))[0];
}
