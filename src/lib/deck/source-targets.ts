/**
 * The coloured sources each colour of a deck needs, read from its spells:
 * Karsten's 99-card target for the colour's most demanding spell, its driver
 * (I-58 requirements 3.1 and 3.2).
 *
 * Deck analysis, I-58 slice 4. The wizard's size repair reads these targets to
 * split the basic lands it adds. The Mana base check (slice 3) does not show
 * them: it computes its own in `colour-source-targets.ts`, which names an X
 * cost "not in the table" where this module reads X as 0, and breaks a tie by
 * the commander, then the name, where this module keeps the first listed
 * spell. Whether the wizard should read them the same way is an open question.
 * Not responsible for: the column itself (`mana-base-tables.ts`), reading a
 * cost (`cost-demand.ts`), counting the sources a deck already has, or
 * excluding a card from driving (3.3).
 *
 * @module deck/source-targets
 */
import { readCostDemand, type CostDemand } from "@/lib/deck/cost-demand";
import type { PipColor } from "@/lib/deck/mana-alignment";
import { sourceTarget } from "@/lib/deck/mana-base-tables";

/** One castable cost of a card: the face a player casts, in Scryfall's notation. */
export interface SpellCost {
  readonly name: string;
  /** Such as "{2}{G}{G}"; empty for a land or a face with no cost */
  readonly manaCost: string;
}

/** A colour's source target and the spell that sets it. */
export interface ColourSourceTarget {
  /** Sources needed, the gold spell's extra one included */
  readonly sources: number;
  /** Karsten's column entry used, such as "1CC" */
  readonly entry: string;
  /** The spell that sets the target: the first listed among the most demanding */
  readonly driver: string;
  /** True when the driver needs pips of another colour too, which adds one source [3.2] */
  readonly gold: boolean;
}

/** The target one spell sets for one of its colours, or null outside the column. */
function targetFor(
  spell: SpellCost,
  demand: CostDemand,
  pips: number
): ColourSourceTarget | null {
  const target = sourceTarget({ manaValue: demand.manaValue, pips });
  if (target.kind === "outside-table") return null;
  const gold = demand.pips.size > 1;
  return {
    sources: target.sources + (gold ? 1 : 0),
    entry: target.entry,
    driver: spell.name,
    gold,
  };
}

/**
 * Karsten's source target for each colour the spells ask for [3]: the 99-card
 * entry of the colour's most demanding spell, plus one when that spell is gold.
 *
 * A cost past the column uses the nearest lower entry with the same pips; a
 * cost with five or more pips of a colour sets no number for it, and the next
 * spell drives instead. List the commander first: it is always a candidate
 * driver (3.3), and a tie keeps the first listed spell.
 *
 * @example
 * sourceTargetsByColour([{ name: "Wrath of God", manaCost: "{2}{W}{W}" }]);
 * // → Map { "W" => { sources: 26, entry: "2CC", driver: "Wrath of God", gold: false } }
 *
 * @param spells - the castable costs of the command zone and the deck
 * @returns one target per colour that some spell's pips ask for
 */
export function sourceTargetsByColour(
  spells: readonly SpellCost[]
): ReadonlyMap<PipColor, ColourSourceTarget> {
  const targets = new Map<PipColor, ColourSourceTarget>();
  for (const spell of spells) {
    const demand = readCostDemand(spell.manaCost);
    for (const [colour, pips] of demand.pips) {
      const candidate = targetFor(spell, demand, pips);
      const current = targets.get(colour);
      if (candidate && (!current || candidate.sources > current.sources)) {
        targets.set(colour, candidate);
      }
    }
  }
  return targets;
}
