/**
 * A colour's mana symbol as the Mana base check writes it (I-58 slice 3), such as "{W}".
 *
 * Deck building (ui). Shared by the source targets and the costs they cannot place, so both
 * write a colour the way the costs are written.
 *
 * @module deck/mana-symbol
 */
import type { PipColor } from "@/lib/deck/mana-alignment";

/**
 * A colour's mana symbol, written as the costs are.
 *
 * @example
 * manaSymbolOf("W"); // → "{W}"
 *
 * @param colour - one of the five colours
 */
export function manaSymbolOf(colour: PipColor): string {
  return `{${colour}}`;
}
