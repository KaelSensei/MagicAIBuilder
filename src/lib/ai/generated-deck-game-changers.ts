/**
 * The Game Changer limit of an AI-generated deck's bracket (I-02 spec,
 * requirement 5.1).
 *
 * Policy:
 * - A card counts when Scryfall's card data marks it `game_changer` at check
 *   time, never by a flag stored earlier (I-03: a count uses the current
 *   list). A card without the field counts as not one: Scryfall sends it on
 *   every collection answer (recorded in `scryfall/fixtures/game-changers-v1.ts`).
 * - The commander and partner count first and are never removed: choosing
 *   another commander is a deckbuilding decision, not a repair (the policy of
 *   `generated-deck-legality.ts`).
 * - The list's Game Changers are kept in the model's order until the limit;
 *   the later ones are removed, so one list always gives the same result.
 * - Permanent Fast Mana has its own lower limit (bracket text of 2026-12-14):
 *   a card over it is removed with its own reason.
 * - Bracket 1 allows none: a thematic exception is the player's to claim at
 *   the table, and the build prompt asks for none (`bracket-brief.ts`).
 *
 * @module ai/generated-deck-game-changers
 */
import {
  BRACKET_DEFINITIONS,
  type BracketLevel,
} from "@/lib/constants/brackets";
import { permanentFastManaIn } from "@/lib/deck/bracket-floor";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** Whether Scryfall's card data puts the card on the official Game Changers list. */
function isGameChanger(card: ScryfallCard): boolean {
  return card.game_changer === true;
}

/** Why copies of a Game Changer were removed: the bracket asked for and its limit. */
export interface OverGameChangerLimit {
  readonly reason: "game_changer" | "permanent_fast_mana";
  readonly bracket: BracketLevel;
  /** The bracket's most such cards, the commanders included; `Infinity` when unlimited */
  readonly limit: number;
}

/** The Game Changer slots a bracket leaves to a generated list, handed out in list order. */
export interface GameChangerSlots {
  /**
   * Takes slots for the copies of one listed card.
   *
   * @returns how many copies are kept (all of a card that is not a Game
   *   Changer), and the limit that refused the others
   */
  readonly admit: (
    card: ScryfallCard,
    copies: number
  ) => {
    readonly admitted: number;
    readonly refusal: OverGameChangerLimit | null;
  };
}

/**
 * The Game Changer slots of a bracket once the command zone has taken its own.
 *
 * @param bracket - The bracket the player asked for
 * @param commandZone - The commander and, when there is one, the partner or Background
 * @returns Slots to call `admit` on once per listed card, in list order
 */
export function gameChangerSlots(
  bracket: BracketLevel,
  commandZone: readonly ScryfallCard[]
): GameChangerSlots {
  const { maxGameChangers, maxPermanentFastMana } =
    BRACKET_DEFINITIONS[bracket];
  const inZone = commandZone.filter(isGameChanger);
  let taken = inZone.length;
  let fastTaken = permanentFastManaIn(inZone.map(({ name }) => name)).length;
  return {
    admit(card, copies) {
      if (!isGameChanger(card)) return { admitted: copies, refusal: null };
      const isFast = permanentFastManaIn([card.name]).length > 0;
      const free = Math.max(0, maxGameChangers - taken);
      const fastFree = isFast
        ? Math.max(0, maxPermanentFastMana - fastTaken)
        : Infinity;
      const admitted = Math.min(copies, free, fastFree);
      taken += admitted;
      if (isFast) fastTaken += admitted;
      if (admitted === copies) return { admitted, refusal: null };
      const refusedByFastMana = fastFree < Math.min(copies, free);
      return {
        admitted,
        refusal: {
          reason: refusedByFastMana ? "permanent_fast_mana" : "game_changer",
          bracket,
          limit: refusedByFastMana ? maxPermanentFastMana : maxGameChangers,
        },
      };
    },
  };
}
