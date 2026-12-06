/**
 * One mana cost read the way Karsten's coloured-source table reads it: its mana value, the pips of
 * each colour, and what the table cannot read (I-58 requirement 3.1).
 *
 * Deck analysis, pure. The wizard's basic split (`source-targets.ts`, I-58 slice 4) and the Mana
 * base check's colour targets (`colour-source-targets.ts`, slice 3) read a cost through this one
 * rule.
 * Not responsible for: the table itself (`mana-base-tables.ts`), which deck rows are read, or
 * what to do with an X cost or a hybrid pip: each caller decides.
 *
 * @module deck/cost-demand
 */
import { PIP_COLORS, type PipColor } from "@/lib/deck/mana-alignment";
import { parseManaCost, type ManaToken } from "@/lib/mana/parse";

/**
 * A kind of mana symbol no single colour has to pay, so it sets no colour's target:
 * - `hybrid`: either half pays it (CR 107.4e), such as {G/W} or {2/W};
 * - `phyrexian`: one mana of its colour or 2 life pays it (CR 107.4f), such as {B/P};
 * - `colourless`: only colourless mana pays it (CR 107.4c), {C};
 * - `snow`: mana from a snow source pays it (CR 107.4h), {S}.
 */
export type OtherManaSymbol = "hybrid" | "phyrexian" | "colourless" | "snow";

/** One cost read as Karsten's table reads it. */
export interface CostDemand {
  /** The mana value off the stack (CR 202.3), X counted as 0 (CR 202.3e) */
  readonly manaValue: number;
  /** Pips each colour alone can pay: hybrid and Phyrexian pips are left out */
  readonly pips: ReadonlyMap<PipColor, number>;
  /** True when the cost holds a variable such as {X}, whose value is chosen on casting (CR 107.3a) */
  readonly variable: boolean;
  /**
   * True when the cost holds a symbol this reader does not know, such as {HW}: its share of the
   * mana value is unknown, so `manaValue` counts it 0 and is only a floor
   */
  readonly unreadable: boolean;
  /** The other kinds of symbol the cost holds, each once, in the order first met */
  readonly otherMana: readonly OtherManaSymbol[];
}

const PIP_COLOR_SET: ReadonlySet<string> = new Set(PIP_COLORS);

/** The one-symbol kinds of mana that are not one of the five colours. */
const OTHER_MANA_COLOURS: ReadonlyMap<string, OtherManaSymbol> = new Map([
  ["C", "colourless"],
  ["S", "snow"],
]);

/** Narrows a mana symbol to one of the five colours. */
function isPipColor(symbol: string): symbol is PipColor {
  return PIP_COLOR_SET.has(symbol);
}

/**
 * Whether a symbol's part is a whole number, such as "2" or "10", rather than a variable such as
 * X or a colour such as the W of {2/W}.
 */
function isNumeral(value: string): boolean {
  return Number.isInteger(Number(value));
}

/**
 * One symbol's share of the mana value (CR 202.3): X counts 0 off the stack
 * (CR 202.3e), and a hybrid symbol its largest component (CR 202.3f), so
 * {2/W} counts 2 and {W/U} or {W/P} counts 1. A symbol the parser does not
 * know counts 0, and the cost says it is `unreadable`.
 */
function manaValueOf(token: ManaToken): number {
  switch (token.kind) {
    case "generic":
      return isNumeral(token.value) ? Number(token.value) : 0;
    case "color":
      return 1;
    case "hybrid":
      return isNumeral(token.left) ? Number(token.left) : 1;
    case "unknown":
      return 0;
  }
  const exhaustive: never = token;
  return exhaustive;
}

/** The kind of a symbol no single colour has to pay, or null for a plain pip or generic mana. */
function otherManaOf(token: ManaToken): OtherManaSymbol | null {
  if (token.kind === "hybrid") {
    return token.right === "P" ? "phyrexian" : "hybrid";
  }
  if (token.kind === "color")
    return OTHER_MANA_COLOURS.get(token.color) ?? null;
  return null;
}

/**
 * The costs one stored cost holds: each half of a `Front // Back` cost on its own, such as Fire //
 * Ice's "{1}{R} // {1}{U}". A land or a card with no mana cost holds one empty cost, which asks
 * for nothing.
 *
 * @param manaCost - a deck row's stored cost, in Scryfall's notation
 * @returns the halves, trimmed
 */
export function castableCosts(manaCost: string): readonly string[] {
  return manaCost.split("//").map((half) => half.trim());
}

/**
 * Reads a cost's mana value, its coloured pips, whether it holds a variable or a symbol it does
 * not know, and the symbols no single colour has to pay. A hybrid or Phyrexian pip, {C} and {S}
 * add to the mana value but to no colour's pips.
 *
 * @example
 * readCostDemand("{1}{G}{G}");
 * // → { manaValue: 3, pips: Map { "G" => 2 }, variable: false, unreadable: false, otherMana: [] }
 *
 * @param manaCost - one cost in Scryfall's notation, such as "{2}{W}{W}"
 * @returns what the cost asks for, as Karsten's table reads it
 */
export function readCostDemand(manaCost: string): CostDemand {
  const pips = new Map<PipColor, number>();
  const otherMana = new Set<OtherManaSymbol>();
  let manaValue = 0;
  let variable = false;
  let unreadable = false;
  for (const token of parseManaCost(manaCost)) {
    manaValue += manaValueOf(token);
    variable ||= token.kind === "generic" && !isNumeral(token.value);
    unreadable ||= token.kind === "unknown";
    const other = otherManaOf(token);
    if (other) otherMana.add(other);
    if (token.kind === "color" && isPipColor(token.color)) {
      pips.set(token.color, (pips.get(token.color) ?? 0) + 1);
    }
  }
  return {
    manaValue,
    pips,
    variable,
    unreadable,
    otherMana: [...otherMana],
  };
}
