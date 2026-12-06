/**
 * One mana cost read the way Karsten's coloured-source table reads it: its mana value and the
 * pips of each colour (I-58 requirement 3.1).
 *
 * Deck analysis, pure. The wizard's basic split (`source-targets.ts`, I-58 slice 4) and the Mana
 * base check's colour targets read a cost through this one rule.
 * Not responsible for: the table itself (`mana-base-tables.ts`), or which deck rows and faces
 * are read.
 *
 * @module deck/cost-demand
 */
import { PIP_COLORS, type PipColor } from "@/lib/deck/mana-alignment";
import { parseManaCost, type ManaToken } from "@/lib/mana/parse";

/** One cost read as Karsten's table reads it. */
export interface CostDemand {
  /** The mana value off the stack (CR 202.3) */
  readonly manaValue: number;
  /** Pips each colour alone can pay: hybrid and Phyrexian pips are left out */
  readonly pips: ReadonlyMap<PipColor, number>;
}

const PIP_COLOR_SET: ReadonlySet<string> = new Set(PIP_COLORS);

/** Narrows a mana symbol to one of the five colours. */
function isPipColor(symbol: string): symbol is PipColor {
  return PIP_COLOR_SET.has(symbol);
}

/**
 * One symbol's share of the mana value (CR 202.3): X counts 0 off the stack
 * (CR 202.3e), and a hybrid symbol its largest component (CR 202.3f), so
 * {2/W} counts 2 and {W/U} or {W/P} counts 1.
 */
function manaValueOf(token: ManaToken): number {
  switch (token.kind) {
    case "generic":
      return /^\d+$/.test(token.value) ? Number(token.value) : 0;
    case "color":
      return 1;
    case "hybrid":
      return /^\d+$/.test(token.left) ? Number(token.left) : 1;
    case "unknown":
      return 0;
  }
  const exhaustive: never = token;
  return exhaustive;
}

/**
 * Reads a cost's mana value and coloured pips. A hybrid or Phyrexian pip sets
 * no colour's target: another kind of mana or life can pay it.
 *
 * @example
 * readCostDemand("{1}{G}{G}"); // → { manaValue: 3, pips: Map { "G" => 2 } }
 *
 * @param manaCost - one cost in Scryfall's notation, such as "{2}{W}{W}"
 * @returns its mana value and the pips of each colour
 */
export function readCostDemand(manaCost: string): CostDemand {
  const pips = new Map<PipColor, number>();
  let manaValue = 0;
  for (const token of parseManaCost(manaCost)) {
    manaValue += manaValueOf(token);
    if (token.kind === "color" && isPipColor(token.color)) {
      pips.set(token.color, (pips.get(token.color) ?? 0) + 1);
    }
  }
  return { manaValue, pips };
}
