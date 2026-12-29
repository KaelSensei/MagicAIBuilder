/**
 * The player's decks as a project reads them (I-113 slice 2): the port, and which of them fill a slot
 * by themselves.
 *
 * Deck analysis, pure. `prisma-project-decks.ts` is the PostgreSQL adapter. The identity is I-60's
 * (`toPlayerStatsDeck`), read from the deck's main build.
 *
 * @module deck/projects/project-decks
 */
import type { ProjectDeck } from "@/lib/deck/project-fill";

/** One of the player's decks. */
export interface OwnedDeck extends ProjectDeck {
  readonly name: string;
  /** One name, two for a pair, none for a deck without a commander yet. */
  readonly commanders: readonly string[];
  /** Whether its format has a commander, the rule I-60 counts identities by. */
  readonly isCommanderDeck: boolean;
  /** Whether it has a commander or a main deck: without either, it has no identity yet. */
  readonly hasCards: boolean;
}

/** Reads decks. It writes none, and rejects when the store fails. */
export interface ProjectDecks {
  /**
   * @param pinnedDeckIds - decks put in a slot, wanted whatever their format is now
   * @returns the player's decks of a format with a commander, and those pinned
   */
  readonly read: (
    userId: string,
    pinnedDeckIds: readonly string[]
  ) => Promise<readonly OwnedDeck[]>;
}

/**
 * Whether a deck may fill a slot: a Commander deck with something in it. A new, empty deck would
 * otherwise read as colourless and count that slot as built.
 */
export const canFillASlot = (deck: OwnedDeck): boolean =>
  deck.isCommanderDeck && deck.hasCards;
