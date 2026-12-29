/**
 * A project as its page shows it: each slot with what it holds now, and the count (I-113 slice 2).
 *
 * Deck analysis, pure. Computed at each read from the player's decks and decisions; the fill itself
 * is `fillProject`'s.
 *
 * @module deck/projects/project-view
 */
import type { IdentityColor } from "@/lib/deck/player-stats";
import {
  fillProject,
  type ProjectProgress,
  type ProjectSlot,
  type SlotFill,
  type SlotFit,
  type SlotPlan,
} from "@/lib/deck/project-fill";
import {
  templateSlots,
  type ProjectTemplate,
} from "@/lib/deck/project-templates";
import type { DeckProject } from "./deck-project";
import { canFillASlot, type OwnedDeck } from "./project-decks";

/** A deck as a slot names it. */
export type SlotDeck = Pick<OwnedDeck, "name" | "commanders"> & {
  readonly id: string;
};

/** Why a deck put in a slot no longer fits it (requirement 3.1). */
export type Misfit =
  | {
      readonly kind: "otherIdentity";
      /** The deck's identity now, in WUBRG order */
      readonly identity: readonly IdentityColor[];
    }
  /** Its format has no commander any more. */
  | { readonly kind: "otherFormat" };

/** What a slot holds. */
type SlotState =
  | {
      readonly state: "built";
      readonly deck: SlotDeck;
      /** Whether the player put the deck there, rather than the default. */
      readonly isPinned: boolean;
      readonly misfit: Misfit | null;
      /** The other decks of the slot's identity, the first created first. */
      readonly alsoFits: readonly SlotDeck[];
    }
  | { readonly state: "planned"; readonly plan: SlotPlan }
  | { readonly state: "empty" }
  | { readonly state: "skipped" };

/** One slot, named by its colour identity. */
export type SlotView = SlotState & {
  readonly key: string;
  readonly identity: readonly IdentityColor[];
};

/** A project in the list. */
export interface ProjectSummary {
  readonly id: string;
  readonly name: string;
  readonly template: ProjectTemplate;
  readonly progress: ProjectProgress;
}

/** A project's page. */
export interface ProjectView extends ProjectSummary {
  readonly slots: readonly SlotView[];
}

/** The template's slots with what the player decided for them. */
function decidedSlots({
  template,
  decisions,
}: DeckProject): readonly ProjectSlot[] {
  const byKey = new Map(decisions.map((decision) => [decision.key, decision]));
  return templateSlots(template).map((slot) => ({
    ...slot,
    ...byKey.get(slot.key),
  }));
}

/** The decks the player put in a slot of these projects. */
export const pinnedDeckIdsOf = (
  projects: readonly DeckProject[]
): readonly string[] =>
  projects.flatMap(({ decisions }) =>
    decisions.flatMap(({ pinnedDeckId }) => pinnedDeckId ?? [])
  );

const slotDeckOf = ({ deckId, name, commanders }: OwnedDeck): SlotDeck => ({
  id: deckId,
  name,
  commanders,
});

/**
 * @param decks - the player's decks, those pinned in the project among them
 * @returns every slot in the template's order, and the progress with its denominator
 */
export function projectViewOf(
  project: DeckProject,
  decks: readonly OwnedDeck[]
): ProjectView {
  const slots = decidedSlots(project);
  const slotsByKey = new Map(slots.map((slot) => [slot.key, slot]));
  const decksById = new Map(decks.map((deck) => [deck.deckId, deck]));
  const pinned = new Set(pinnedDeckIdsOf([project]));
  const fill = fillProject(
    slots,
    decks.filter((deck) => pinned.has(deck.deckId) || canFillASlot(deck))
  );
  const { id, name, template } = project;
  return {
    id,
    name,
    template,
    progress: fill.progress,
    slots: fill.slots.flatMap((filled) => {
      const slot = slotsByKey.get(filled.slotKey);
      if (slot === undefined) return [];
      const { key, identity } = slot;
      return { key, identity, ...stateOf(filled, slot, decksById) };
    }),
  };
}

function stateOf(
  filled: SlotFill,
  slot: ProjectSlot,
  decksById: ReadonlyMap<string, OwnedDeck>
): SlotState {
  switch (filled.state) {
    case "built": {
      const [held, ...others] = [filled.deckId, ...filled.alsoFits].flatMap(
        (deckId) => decksById.get(deckId) ?? []
      );
      if (held === undefined) return { state: "empty" };
      return {
        state: "built",
        deck: slotDeckOf(held),
        isPinned: held.deckId === slot.pinnedDeckId,
        misfit: misfitOf(held, filled.fit),
        alsoFits: others.map(slotDeckOf),
      };
    }
    case "planned":
      return { state: "planned", plan: filled.plan };
    case "empty":
    case "skipped":
      return { state: filled.state };
    default: {
      const unhandled: never = filled;
      return unhandled;
    }
  }
}

function misfitOf({ isCommanderDeck }: OwnedDeck, fit: SlotFit): Misfit | null {
  if (!isCommanderDeck) return { kind: "otherFormat" };
  return fit.kind === "fits"
    ? null
    : { kind: "otherIdentity", identity: fit.deckIdentity };
}
