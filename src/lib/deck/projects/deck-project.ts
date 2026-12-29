/**
 * A player's project over their own decks: its words, its bounds and what the player decides for a
 * slot (I-113 slice 2,
 * `docs/product/specs/i113-a-project-across-my-own-decks-the-32-colour-identities-and-other-slot-grids.md`).
 *
 * Deck building context, pure. What a slot holds is not here: it is computed at each read
 * (`project-view.ts`), never stored.
 *
 * @module deck/projects/deck-project
 */
import type { ProjectTemplate } from "@/lib/deck/project-templates";

/** The most projects one player keeps: a technical bound on what one read computes, not a paid limit. */
export const MAX_PROJECTS = 50;

/** The longest name of a project, as for a deck folder. */
export const MAX_PROJECT_NAME = 80;

/** The longest note of a plan: a sentence or two. */
export const MAX_PLAN_NOTE = 200;

/** The commander a player means to build in a slot. */
export interface CommanderPlan {
  /** Scryfall's id of the card, the same for all its printings. */
  readonly commanderOracleId: string;
  /** Its whole English name, from Scryfall. */
  readonly commanderName: string;
  readonly note?: string;
}

/** What the player decided for one slot. A slot without a decision has none. */
export interface SlotDecision {
  /** The slot's key within its template, such as "WU" */
  readonly key: string;
  readonly pinnedDeckId?: string;
  readonly plan?: CommanderPlan;
  readonly skipped: boolean;
}

/** Where a slot is: its key within one project. */
export interface SlotAddress {
  readonly projectId: string;
  readonly key: string;
}

/** One change of one slot; the slot's other decisions stay. */
export type SlotChange =
  /** Puts a deck in the slot; null goes back to the deck that fills it by default. */
  | { readonly kind: "pin"; readonly deckId: string | null }
  /** Plans a commander; null forgets the plan. */
  | { readonly kind: "plan"; readonly plan: CommanderPlan | null }
  | { readonly kind: "skip"; readonly skipped: boolean };

/** A project before it is stored. */
export interface NewDeckProject {
  readonly name: string;
  readonly template: ProjectTemplate;
}

/** A stored project, with the slots the player decided something for. */
export interface DeckProject extends NewDeckProject {
  readonly id: string;
  readonly decisions: readonly SlotDecision[];
}
