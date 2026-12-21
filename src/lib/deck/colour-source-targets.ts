/**
 * Each colour's source target in a Commander deck: Karsten's 99-card value for the colour's most
 * demanding spell, its driver, and the demand behind it, card by card (I-58 requirements 3.1 to
 * 3.4 and 3.7).
 *
 * Context: deck analysis, mana base (I-58 slice 3, second half). Pure and read-only: the same
 * deck gives the same targets whatever the order of its rows, and nothing here states a
 * probability. The numbers are Karsten's (`mana-base-tables.ts`); a cost is read by
 * `cost-demand.ts`. Each colour holds its target beside its demand, so the current sources
 * (requirement 3.5) can sit beside the target.
 * Not responsible for: the sources a deck holds (3.5, 3.6: `colour-land-sources.ts`), turn-1
 * sources (3.8, 3.9), keeping the cards the player skips (3.3: the panel does), or the words on
 * screen (`components/deck/ManaBaseSourceTargets.tsx`).
 *
 * The rules, from the I-58 spec and Karsten's article [3]:
 * - **Which cards.** The commander and, with a partner ability, the second commander are always
 *   candidate drivers (3.3; CR 903.3, 702.124a), though they start in the command zone (CR
 *   903.6). Then the 99's main-deck rows. The companion starts outside the game (CR 702.139a),
 *   and Considering and the sideboard are not in the deck (CR 100.4), so none of them drives.
 * - **Which costs.** Each half of a stored `Front // Back` cost is a candidate driver: a split
 *   card's halves (CR 709.3) and an adventurer's two parts (CR 716.3) are cast one at a time, and
 *   so are a modal double-faced card's faces (CR 712.8b). Deck rows built from Scryfall store a
 *   modal double-faced card's front cost only, so there its back face sets nothing.
 * - **One card, counted once.** A player casts one half at a time, so in each colour a card
 *   counts once and holds one row of the demand table: its most demanding half in that colour
 *   (the gold +1 included), or the half printed first on a tie. Its copies are its rows added,
 *   never once per half. A half that asks for another colour counts in that colour.
 * - **Mana value and pips.** By `cost-demand.ts` (CR 202.3; a hybrid symbol at its largest
 *   component, CR 202.3f). A cost maps by its mana value and that colour's pips, such as
 *   {1}{G}{G} to 1CC, 28 sources. Past the column, the published entry with the same pips and the
 *   nearest lower mana value, said on screen (3.1). Nothing is extrapolated.
 * - **Gold.** A cost with pips of two or more colours adds one source to the target of each of
 *   them, "because for gold cards, you need all colors to be present" [3] (3.2).
 * - **Asks for no colour, named nowhere.** A land (played, not cast: CR 305.1, 305.9), a card
 *   with no mana cost (CR 118.6), and a generic-only cost such as {1}, {0} or {X}{X}, which any
 *   type of mana pays (CR 107.4b).
 * - **Not in the table, named with the reason.**
 *   - A symbol the cost reader does not know, such as {HW}: the cost's mana value, and so its
 *     entry, is unknown, so none of its pips is placed. Never counted as 0 in silence.
 *   - An X cost with a coloured symbol: X is chosen on casting (CR 107.3a), and Karsten counts
 *     such a spell by "the typical amount of lands that you expect to tap" [3], which only the
 *     player knows.
 *   - Five or more pips of one colour: the column stops at four.
 *   - A hybrid pip, which Karsten counts against "combined sources of either color" [3] (CR
 *     107.4e); a Phyrexian pip, which 2 life can pay (CR 107.4f); {C} and {S}, which Karsten
 *     treats "as colors in their own right" [3] (CR 107.4c, 107.4h). These set no single
 *     colour's target; the plain pips of the same cost still do.
 * - **Not needed on curve.** A card the player skips, the commander included, drives no colour,
 *   with either of its halves; the next card drives (3.3). It stays in the demand table, at its
 *   own place. A colour whose cards are all skipped has no target.
 * - **Ties.** Two drivers with the same target: the commander first, then the first name in
 *   order, so the answer never depends on the row order.
 *
 * Source [3]: Frank Karsten, "How Many Sources Do You Need to Consistently Cast Your Spells? A
 * 2022 Update", TCGplayer, 2022-08-02, updated 2025-02-13,
 * https://www.tcgplayer.com/content/article/How-Many-Sources-Do-You-Need-to-Consistently-Cast-Your-Spells-A-2022-Update/dc23a7d2-0a16-4c0b-ad36-586fcca03ad8/
 * (the page renders by script); read through TCGplayer's content API on 2026-11-10 and again on
 * 2026-12-06.
 *
 * @module deck/colour-source-targets
 */
import {
  castableCosts,
  readCostDemand,
  type OtherManaSymbol,
} from "./cost-demand";
import { PIP_COLORS, type PipColor } from "./mana-alignment";
import { sourceTarget, type SourceTarget } from "./mana-base-tables";
import { compareCardNames } from "./sorted-unique-names";
import type { DeckCard } from "./types";

export type { OtherManaSymbol } from "./cost-demand";

/** No card skipped: every card can drive. */
const NO_CARD: ReadonlySet<string> = new Set();

/** A deck row as the targets read it. */
export type DemandRow = Pick<DeckCard, "name" | "manaCost" | "quantity">;

/** What the targets read. */
export interface ColourSourceTargetsInput {
  /** The commander and, with a partner ability, the second commander (3.3) */
  readonly commanders: readonly DemandRow[];
  /** The 99: main-deck rows only, never Considering or the sideboard */
  readonly library: readonly DemandRow[];
  /** Names of the cards the player says are not needed on curve: none drives (3.3). None unless given */
  readonly notOnCurve?: ReadonlySet<string>;
}

/** Karsten's entry for a cost: exact, or the nearest lower one with the same pips (3.1). */
export type TableEntry = Exclude<SourceTarget, { kind: "outside-table" }>;

/** One card in a colour's demand. */
export interface DemandCard {
  readonly name: string;
  /** The cost read, one half of a split card or an adventurer, such as "{2}{W}{W}" */
  readonly cost: string;
  /** Copies, the rows of one card added */
  readonly copies: number;
  /** True for a commander, which drives from the command zone (3.3) */
  readonly commander: boolean;
  /** Pips of two or more colours: Karsten adds one source to each [3] (3.2) */
  readonly gold: boolean;
}

/** The cards of one colour that share a mana value and a pip count (3.4). */
export interface DemandGroup {
  readonly manaValue: number;
  /** Pips of the colour */
  readonly pips: number;
  readonly entry: TableEntry;
  /** The most demanding first (gold +1 included), then a commander, then by name */
  readonly cards: readonly DemandCard[];
}

/** Karsten's target for one colour and the spell that sets it, its driver (3.1, 3.2, 3.7). */
export interface SourceTargetLine {
  /** The entry's sources, plus one when the driver is gold */
  readonly sources: number;
  readonly entry: TableEntry;
  /** The driver's mana value: at 1, only untapped sources count for it (3.6) */
  readonly manaValue: number;
  readonly driver: DemandCard;
}

/** One colour the deck's spells ask for. The current sources (3.5) will sit beside the target. */
export interface ColourDemand {
  readonly colour: PipColor;
  /** Null when the player skipped every card that could set it (3.3) */
  readonly target: SourceTargetLine | null;
  /** The colour's cards the player skipped as not needed on curve, the most demanding first (3.3) */
  readonly skipped: readonly string[];
  /** Cards in the demand, each once whatever its halves: one card or twenty may set the target */
  readonly spells: number;
  /** The groups in the order of their most demanding card, a skipped one included */
  readonly demand: readonly DemandGroup[];
}

/** A cost the table cannot place, named with the reason instead of a guessed number. */
export type UnplacedCost =
  | { readonly reason: "x-cost"; readonly name: string; readonly cost: string }
  | {
      readonly reason: "unknown-symbol";
      readonly name: string;
      readonly cost: string;
    }
  | {
      readonly reason: "more-pips-than-the-table";
      readonly name: string;
      readonly cost: string;
      readonly colour: PipColor;
      readonly pips: number;
    }
  | {
      readonly reason: "other-mana";
      readonly name: string;
      readonly cost: string;
      /** The kinds of symbol that set no single colour's target */
      readonly symbols: readonly OtherManaSymbol[];
    };

/** The targets of every colour the deck asks for, in WUBRG order, and the costs not placed. */
export interface ColourSourceTargets {
  readonly colours: readonly ColourDemand[];
  /** By name, then cost */
  readonly notPlaced: readonly UnplacedCost[];
}

/** One card of the command zone or the 99, the copies of its rows added. */
interface ReadCard {
  readonly name: string;
  /** The stored cost, both halves of a split card or an adventurer */
  readonly manaCost: string;
  readonly copies: number;
  readonly commander: boolean;
}

/** One cost of a card placed in one colour's column. */
interface Placed {
  readonly card: DemandCard;
  readonly manaValue: number;
  readonly pips: number;
  readonly entry: TableEntry;
}

/** Where the costs go: each colour's cards, and the costs not placed. */
interface Placement {
  /** By colour, then by card name: the card's most demanding cost in that colour */
  readonly byColour: Map<PipColor, Map<string, Placed>>;
  readonly notPlaced: UnplacedCost[];
}

/** The sources one placed card asks for: its entry, plus one when it is gold (3.2). */
function sourcesOf(placed: Placed): number {
  return placed.entry.sources + (placed.card.gold ? 1 : 0);
}

/** The most demanding first, then a commander, then by name, whatever the row order. */
function byDemand(left: Placed, right: Placed): number {
  return (
    sourcesOf(right) - sourcesOf(left) ||
    Number(right.card.commander) - Number(left.card.commander) ||
    compareCardNames(left.card.name, right.card.name)
  );
}

/** Every card of the command zone and the 99, once per name, the copies of its rows added. */
function readCards(input: ColourSourceTargetsInput): readonly ReadCard[] {
  const rows = [
    ...input.commanders.map((row) => ({ row, commander: true })),
    ...input.library.map((row) => ({ row, commander: false })),
  ];
  const cards = new Map<string, ReadCard>();
  for (const { row, commander } of rows) {
    const copies = (cards.get(row.name)?.copies ?? 0) + row.quantity;
    const { name, manaCost } = row;
    cards.set(name, { name, manaCost, copies, commander });
  }
  return [...cards.values()];
}

/** Keeps a card's most demanding cost in one colour: on a tie, the half printed first. */
function keepMostDemanding(byCard: Map<string, Placed>, placed: Placed): void {
  const kept = byCard.get(placed.card.name);
  if (!kept || sourcesOf(placed) > sourcesOf(kept)) {
    byCard.set(placed.card.name, placed);
  }
}

/** Places one cost's plain pips in their colours' columns, and names what the table cannot place. */
function place(card: ReadCard, cost: string, placement: Placement): void {
  const { name, copies, commander } = card;
  const demand = readCostDemand(cost);
  if (demand.unreadable) {
    placement.notPlaced.push({ reason: "unknown-symbol", name, cost });
    return;
  }
  if (demand.pips.size === 0 && demand.otherMana.length === 0) return;
  if (demand.variable) {
    placement.notPlaced.push({ reason: "x-cost", name, cost });
    return;
  }
  if (demand.otherMana.length > 0) {
    const symbols = demand.otherMana;
    placement.notPlaced.push({ reason: "other-mana", name, cost, symbols });
  }
  const gold = demand.pips.size > 1;
  const demandCard = { name, cost, copies, commander, gold };
  for (const [colour, pips] of demand.pips) {
    const entry = sourceTarget({ manaValue: demand.manaValue, pips });
    if (entry.kind === "outside-table") {
      const reason = "more-pips-than-the-table";
      placement.notPlaced.push({ reason, name, cost, colour, pips });
      continue;
    }
    const byCard = placement.byColour.get(colour) ?? new Map<string, Placed>();
    const { manaValue } = demand;
    keepMostDemanding(byCard, { card: demandCard, manaValue, pips, entry });
    placement.byColour.set(colour, byCard);
  }
}

/**
 * One colour's cards grouped by mana value and pips. The cards come sorted by demand, the order
 * that picks the driver, and a group takes the place of its first card: unless the player skips
 * cards, the driver's row comes first, even when the gold +1 or the commander decides it.
 */
function demandGroups(
  byDemandOrder: readonly Placed[]
): readonly DemandGroup[] {
  const groups = new Map<string, { head: Placed; members: Placed[] }>();
  for (const one of byDemandOrder) {
    const key = JSON.stringify([one.manaValue, one.pips]);
    const group = groups.get(key);
    if (group) group.members.push(one);
    else groups.set(key, { head: one, members: [one] });
  }
  return [...groups.values()].map(({ head, members }) => ({
    manaValue: head.manaValue,
    pips: head.pips,
    entry: head.entry,
    cards: members.map(({ card }) => card),
  }));
}

/** The target the driver sets: its entry's sources, plus one when it is gold (3.2). */
function targetSetBy(driver: Placed): SourceTargetLine {
  return {
    sources: sourcesOf(driver),
    entry: driver.entry,
    manaValue: driver.manaValue,
    driver: driver.card,
  };
}

/**
 * One colour's target, driver and demand, or nothing when no card asks for it. The driver is the
 * most demanding card the player did not skip.
 */
function colourDemand(
  colour: PipColor,
  placed: readonly Placed[],
  notOnCurve: ReadonlySet<string>
): readonly ColourDemand[] {
  if (placed.length === 0) return [];
  const byDemandOrder = placed.toSorted(byDemand);
  const driver = byDemandOrder.find(({ card }) => !notOnCurve.has(card.name));
  return [
    {
      colour,
      target: driver ? targetSetBy(driver) : null,
      skipped: byDemandOrder.flatMap(({ card }) =>
        notOnCurve.has(card.name) ? [card.name] : []
      ),
      spells: placed.length,
      demand: demandGroups(byDemandOrder),
    },
  ];
}

/** Orders the costs not placed by name, then cost. */
function byNameThenCost(left: UnplacedCost, right: UnplacedCost): number {
  return (
    compareCardNames(left.name, right.name) ||
    compareCardNames(left.cost, right.cost)
  );
}

/**
 * Karsten's source target for each colour the command zone and the 99 ask for [3], with the
 * spell that drives it and the cards behind it, and every cost the table cannot place, named.
 *
 * @example
 * buildColourSourceTargets({
 *   commanders: [],
 *   library: [{ name: "Wrath of God", manaCost: "{2}{W}{W}", quantity: 1 }],
 * });
 * // → { colours: [{ colour: "W", target: { sources: 26, entry: { kind: "exact", entry: "2CC",
 * //     sources: 26 }, driver: { name: "Wrath of God", … } }, skipped: [], spells: 1,
 * //     demand: […] }], notPlaced: [] }
 *
 * @param input - the commanders, the 99's main-deck rows and the cards not needed on curve
 * @returns one line per colour asked for, in WUBRG order, and the costs not placed
 */
export function buildColourSourceTargets(
  input: ColourSourceTargetsInput
): ColourSourceTargets {
  const notOnCurve = input.notOnCurve ?? NO_CARD;
  const placement: Placement = { byColour: new Map(), notPlaced: [] };
  for (const card of readCards(input)) {
    // Each distinct cost once: two halves printing the same cost place identically, and a cost
    // the table cannot place names the card once.
    for (const cost of new Set(castableCosts(card.manaCost))) {
      place(card, cost, placement);
    }
  }
  return {
    colours: PIP_COLORS.flatMap((colour) =>
      colourDemand(
        colour,
        [...(placement.byColour.get(colour)?.values() ?? [])],
        notOnCurve
      )
    ),
    notPlaced: placement.notPlaced.toSorted(byNameThenCost),
  };
}
