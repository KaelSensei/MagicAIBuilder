/**
 * The port a player's projects are kept behind (I-113 slice 2).
 *
 * Deck building context, types only. `prisma-deck-project-store.ts` is the PostgreSQL adapter and
 * `testing/in-memory-deck-project-store.ts` the fake; both pass
 * `testing/deck-project-store-contract.ts`.
 *
 * Every call names the player: a project of somebody else answers as one that does not exist. No
 * call writes a deck.
 *
 * @module deck/projects/deck-project-store
 */
import type {
  DeckProject,
  NewDeckProject,
  SlotAddress,
  SlotChange,
} from "./deck-project";

/** Where the projects are kept. Every call rejects when the store fails. */
export interface DeckProjectStore {
  /** @returns the player's projects, the first created first */
  readonly list: (userId: string) => Promise<readonly DeckProject[]>;
  readonly find: (userId: string, id: string) => Promise<DeckProject | null>;
  /** @returns the new project's id, or null, with nothing written, for a player who has `MAX_PROJECTS` */
  readonly create: (
    userId: string,
    project: NewDeckProject
  ) => Promise<string | null>;
  /** @returns false without the project */
  readonly rename: (
    userId: string,
    id: string,
    name: string
  ) => Promise<boolean>;
  /** Removes a project and its decisions, and no deck. Without it, does nothing. */
  readonly remove: (userId: string, id: string) => Promise<void>;
  /**
   * Changes one thing of one slot, all or nothing. A deck put in a slot leaves the slot it was put in
   * before: it stands in one slot of a project at most.
   *
   * @returns `notFound` without the project, `deckGone` when the deck was deleted meanwhile
   */
  readonly decide: (
    userId: string,
    slot: SlotAddress,
    change: SlotChange
  ) => Promise<"decided" | "notFound" | "deckGone">;
}
