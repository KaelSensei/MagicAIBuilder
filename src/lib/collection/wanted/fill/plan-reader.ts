/**
 * The port through which the wanted list reads what a player's decks still miss (I-56 slice 2).
 *
 * Collection context, application, types only. `prisma-plan-reader.ts` is the PostgreSQL adapter and
 * `testing/in-memory-plan-reader.ts` the fake; both pass `testing/plan-reader-contract.ts`. What is
 * missing is I-06's acquisition plan, as the collection page shows it.
 *
 * @module collection/wanted/fill/plan-reader
 */
import type { AcquisitionPlanItem } from "@/lib/collection/acquisition-plan";

/** A deck to choose. */
export interface PlanDeck {
  readonly id: string;
  readonly name: string;
}

/** Where the plan is read. Every call names the player, and rejects when the store fails. */
export interface PlanReader {
  /** @returns the player's decks, the one changed last first */
  readonly decks: (userId: string) => Promise<readonly PlanDeck[]>;
  /**
   * @param deckIds - the decks to count, or null for all of them
   * @returns the printings these decks still miss, net of the copies owned; null when one of the
   *   decks is not the player's, whether it exists or not
   */
  readonly missing: (
    userId: string,
    deckIds: readonly string[] | null
  ) => Promise<readonly AcquisitionPlanItem[] | null>;
}
