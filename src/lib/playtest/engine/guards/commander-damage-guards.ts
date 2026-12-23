/**
 * When a commander-damage tally changes nothing today: no tally at this table, an unknown
 * opponent, a creature that is not a commander, an amount the tally refuses, or a correction of
 * more than was dealt.
 *
 * Context: playtest, the engine's guard table; the guards of the transitions in
 * `commander-damage.ts`, composed with the other concerns' tables by `command-guards.ts`.
 * Rules: only Commander tallies commander damage (CR 903.10a, 903.12h).
 * Not responsible for: the tally itself (`commander-damage.ts`), the player's own life
 * (`life-guards.ts`).
 *
 * @module playtest/engine/guards/commander-damage-guards
 */

import {
  damageDealt,
  isCommanderDamageAmount,
  isDamageCorrection,
  isTallySeat,
  offersCommanderDamage,
} from "@/lib/playtest/engine/commander-damage";
import {
  guard,
  whileChoosingBottom,
  type PlaytestCommandGuard,
  type PlaytestGuardTable,
} from "@/lib/playtest/engine/guards/shared";

type TallyCommandType = "commanderDamage" | "correctCommanderDamage";

/** What recording a hit and correcting one both check, in the order their transitions do. */
const tallyGuards = (
  type: TallyCommandType
): readonly PlaytestCommandGuard[] => [
  whileChoosingBottom,
  // CR 903.12h: Brawl does not use commander damage; only Commander offers the tally.
  guard(type, "no-commander-damage", (state) => !offersCommanderDamage(state)),
  guard(
    type,
    "unknown-opponent",
    (state, { opponent }) => !isTallySeat(state, opponent)
  ),
  // CR 903.10a counts combat damage dealt by a commander, so only a commander's is tallied.
  guard(
    type,
    "not-a-commander",
    (state, { commanderId }) => !state.commanderIds.includes(commanderId)
  ),
  guard(
    type,
    "bad-commander-damage",
    (_state, { amount }) => !isCommanderDamageAmount(amount)
  ),
];

/** The guards of `commanderDamage` and `correctCommanderDamage`. */
export const COMMANDER_DAMAGE_GUARDS: PlaytestGuardTable<TallyCommandType> = {
  commanderDamage: tallyGuards("commanderDamage"),
  correctCommanderDamage: [
    ...tallyGuards("correctCommanderDamage"),
    guard(
      "correctCommanderDamage",
      "more-than-dealt",
      (state, mistake) =>
        !isDamageCorrection(
          damageDealt(state.commanderDamage, mistake),
          mistake.amount
        )
    ),
  ],
};
