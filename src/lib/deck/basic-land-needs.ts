/**
 * How much each colour of a deck needs basic lands: the sources to aim at, the sources it has, and
 * the cards that ask for it (I-76 requirement 6.2).
 *
 * Deck building, pure. A colour's target is the Mana base check's (`colour-source-targets.ts`) and
 * its sources are the deck's land sources (`colour-land-sources.ts`), so the two screens agree.
 * That check names some costs without giving them a number. A split of basics cannot leave those
 * colours out, so it aims at an estimate, which the page shows as such:
 * - **An X cost** counts X as 0, as the AI builder's size repair does (`source-targets.ts`).
 * - **Five pips or more of one colour** count as the four where Karsten's table stops.
 * - **A pip something else can pay,** hybrid or Phyrexian (CR 107.4e, 107.4f), asks for half the
 *   sources. It asks for none when the deck already needs its other colour.
 *
 * Not responsible for: dealing the basics (`basic-land-split.ts`).
 *
 * @module deck/basic-land-needs
 */
import { parseManaCost } from "@/lib/mana/parse";
import { classifyRows } from "./classified-rows";
import { commandZoneExceptions } from "./color-identity";
import {
  countColourLandSources,
  sourcesForDriver,
  type ColourLandSources,
} from "./colour-land-sources";
import {
  buildColourSourceTargets,
  type SourceTargetLine,
} from "./colour-source-targets";
import { castableCosts, readCostDemand } from "./cost-demand";
import { PIP_COLORS, type PipColor } from "./mana-alignment";
import { identityOf } from "./mana-base-check";
import { sourceTarget } from "./mana-base-tables";
import type { Deck, DeckCard } from "./types";

/** The most pips of one colour Karsten's table holds. */
const MOST_PIPS_IN_TABLE = 4;

/**
 * Where a colour's aim comes from: the Mana base check's `target`, an `estimate` for costs that
 * check gives no number, or nothing, because no card asks for the colour.
 */
export type ColourNeedBasis = "target" | "estimate" | "notAsked";

/** One colour, before any basic is dealt. */
export interface ColourNeed {
  readonly colour: PipColor;
  readonly basis: ColourNeedBasis;
  /** The sources to aim at, 0 when no card asks for the colour. */
  readonly aim: number;
  /** The deck's land sources that count for the aim. */
  readonly sources: number;
  /** True when a one-mana spell sets the target, so `sources` is the lands that can pay on turn 1. */
  readonly turnOneOnly: boolean;
  /** All the deck's land sources of the colour. */
  readonly lands: number;
  /** How many cards ask for the colour, the command zone's included. */
  readonly spells: number;
}

/** The needs of a deck's colours. */
export interface DeckColourNeeds {
  /** In WUBRG order; empty when the deck may run no coloured basic. */
  readonly colours: readonly ColourNeed[];
  /** False while no card of the 99 asks for a colour: the command zone alone says too little. */
  readonly libraryAsks: boolean;
}

/** One card's share of a colour's demand. */
interface CardAsk {
  readonly name: string;
  readonly aim: number;
}

/**
 * What each colour of a deck needs.
 *
 * @param deck - the deck with the cards proposed for it; its Considering and sideboard rows are
 *   not read
 * @returns one need per colour whose basic lands the deck may run
 */
export function colourNeedsOf(deck: Deck): DeckColourNeeds {
  const commanders = [deck.commander, deck.partner].flatMap(
    (card) => card ?? []
  );
  const library = deck.cards.filter(({ zone }) => zone === "main");
  const cards = [...commanders, ...library];
  const asked = coloursAskedBy(cards);
  const colours = basicLandColours(deck, identityOf(commanders), asked);
  const targets = buildColourSourceTargets({ commanders, library });
  const { colours: sources } = countColourLandSources({
    rows: classifyRows(library),
    identity: identityOf(commanders),
    colours,
  });
  return {
    colours: sources.map((now) => {
      const demand = targets.colours.find(
        ({ colour }) => colour === now.colour
      );
      return demand?.target
        ? withTarget(now, demand.target, demand.spells)
        : withoutTarget(now, asksFor(now.colour, cards, asked));
    }),
    libraryAsks: colours.some(
      (colour) => asksFor(colour, library, asked).length > 0
    ),
  };
}

/** The colours some cost asks for with a pip that nothing else can pay. */
function coloursAskedBy(cards: readonly DeckCard[]): ReadonlySet<PipColor> {
  return new Set(
    cards
      .flatMap(({ manaCost }) => castableCosts(manaCost))
      .flatMap((cost) => [...readCostDemand(cost).pips.keys()])
  );
}

/**
 * The colours whose basic lands the deck may run: the command zone's (CR 903.5d), and for a
 * rulebreaker that admits any basic land (CR 903.5e), those its cards ask for besides.
 */
function basicLandColours(
  deck: Deck,
  identity: readonly PipColor[],
  asked: ReadonlySet<PipColor>
): readonly PipColor[] {
  const anyBasic = commandZoneExceptions(deck).some(
    ({ kind }) => kind === "any-basic-land" || kind === "any-land"
  );
  return PIP_COLORS.filter(
    (colour) => identity.includes(colour) || (anyBasic && asked.has(colour))
  );
}

/** The cards that ask for a colour, each once, with the sources its most demanding cost aims at. */
function asksFor(
  colour: PipColor,
  cards: readonly DeckCard[],
  asked: ReadonlySet<PipColor>
): readonly CardAsk[] {
  const aims = new Map<string, number>();
  for (const { name, manaCost } of cards) {
    for (const cost of castableCosts(manaCost)) {
      const aim = aimOf(colour, cost, asked);
      if (aim > (aims.get(name) ?? 0)) aims.set(name, aim);
    }
  }
  return [...aims].map(([name, aim]) => ({ name, aim }));
}

/** The sources of a colour one cost aims at, estimated as the module header says; 0 for none. */
function aimOf(
  colour: PipColor,
  cost: string,
  asked: ReadonlySet<PipColor>
): number {
  const { pips, manaValue } = readCostDemand(cost);
  const own = pips.get(colour) ?? 0;
  const shared = asked.has(colour) ? 0 : sharedPips(colour, cost, asked);
  if (own + shared === 0) return 0;
  const entry = sourceTarget({
    manaValue,
    pips: Math.min(own + shared, MOST_PIPS_IN_TABLE),
  });
  if (entry.kind === "outside-table") return 0;
  return own > 0 ? entry.sources : entry.sources / 2;
}

/** The pips a colour can pay and the deck's other needs do not already cover. */
function sharedPips(
  colour: PipColor,
  cost: string,
  asked: ReadonlySet<PipColor>
): number {
  const alreadyNeeded: ReadonlySet<string> = asked;
  return parseManaCost(cost).filter(
    (token) =>
      token.kind === "hybrid" &&
      (token.left === colour || token.right === colour) &&
      !alreadyNeeded.has(token.left) &&
      !alreadyNeeded.has(token.right)
  ).length;
}

function withTarget(
  now: ColourLandSources,
  target: SourceTargetLine,
  spells: number
): ColourNeed {
  const counted = sourcesForDriver(now, target.manaValue);
  const turnOneOnly = counted.kind === "turn-one-only";
  return {
    colour: now.colour,
    basis: "target",
    aim: target.sources,
    sources: turnOneOnly ? counted.turnOne : counted.lands,
    turnOneOnly,
    lands: now.lands,
    spells,
  };
}

function withoutTarget(
  { colour, lands }: ColourLandSources,
  asks: readonly CardAsk[]
): ColourNeed {
  return {
    colour,
    basis: asks.length > 0 ? "estimate" : "notAsked",
    aim: Math.max(0, ...asks.map(({ aim }) => aim)),
    sources: lands,
    turnOneOnly: false,
    lands,
    spells: asks.length,
  };
}
