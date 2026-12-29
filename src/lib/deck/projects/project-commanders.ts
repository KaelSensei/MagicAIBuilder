/**
 * The commander of a plan, as Scryfall describes it (I-113 slice 2): the port, and what a slot asks
 * of it.
 *
 * Deck building context. The player's request only names a card: its name, its identity and whether
 * it can lead a deck come from Scryfall's answer (`scryfall-project-commanders.ts`).
 *
 * @module deck/projects/project-commanders
 */
import { isCommanderEligible } from "@/lib/deck/commander-eligibility";
import type { IdentityColor } from "@/lib/deck/player-stats";
import { inWubrgOrder } from "@/lib/deck/project-fill";
import { oracleIdOf, wholeNameOf } from "@/lib/scryfall/reversible";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A card a player may plan. */
export interface PlannableCard {
  readonly oracleId: string;
  /** Its whole English name. */
  readonly name: string;
  /** CR 903.4: its colour identity, which is the deck's when it leads alone. */
  readonly identity: readonly IdentityColor[];
  /** CR 903.3: whether it can be a commander. */
  readonly canLead: boolean;
}

/** What asking for a card came to. */
export type CommanderRead =
  | { readonly state: "served"; readonly card: PlannableCard }
  /** Scryfall has no such card. */
  | { readonly state: "gone" }
  /** No answer: nobody can tell. */
  | { readonly state: "unknown" };

/** Reads one card by its Oracle id; never throws for Scryfall. */
export interface ProjectCommanders {
  readonly read: (oracleId: string) => Promise<CommanderRead>;
}

/** @returns the card a plan may name, `gone` for one Scryfall gives no Oracle id */
export function commanderReadOf(card: ScryfallCard): CommanderRead {
  const oracleId = oracleIdOf(card);
  if (oracleId === undefined) return { state: "gone" };
  return {
    state: "served",
    card: {
      oracleId,
      name: wholeNameOf(card.name),
      identity: inWubrgOrder(card.color_identity),
      canLead: isCommanderEligible(card),
    },
  };
}
