/**
 * What the player settles before a run of the opening simulation: the table it is played at and
 * the mulligan policy it is played by (I-21 requirements 3.1 and 3.4).
 *
 * Context: playtest, the opening simulation. Pure. Not responsible for: the seed (`seed.ts`), or
 * what either choice changes (`simulated-library.ts`, `keep-policy.ts`).
 *
 * @module playtest/opening-simulation/simulation-settings
 */
import { usualTable, type TableSize } from "@/lib/deck/cards-drawn";
import type { DeckFormat } from "@/lib/deck/formats";
import { offersMultiplayerChoice } from "@/lib/playtest/free-mulligan";
import { policiesFor, type KeepPolicy } from "./keep-policy";

/** The table and the policy of a run. */
export interface SimulationSettings {
  readonly table: TableSize;
  readonly policy: KeepPolicy;
}

/**
 * The settings a deck of a format is simulated with. A choice the format does not offer, as after
 * the deck changes format, gives way to the format's own: its usual table, and "2 to 5 lands".
 *
 * @param format - the deck's format
 * @param chosen - what the player last chose; null before any choice
 */
export function settingsFor(
  format: DeckFormat,
  chosen: SimulationSettings | null
): SimulationSettings {
  if (chosen === null) return { table: usualTable(format), policy: "lands" };
  return {
    table: offersMultiplayerChoice(format) ? chosen.table : usualTable(format),
    policy: policiesFor(format).includes(chosen.policy)
      ? chosen.policy
      : "lands",
  };
}
