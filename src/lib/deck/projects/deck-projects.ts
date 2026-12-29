/**
 * What a player does with their deck projects (I-113 slice 2): list them, open one, create, rename
 * and delete one, and decide what a slot holds.
 *
 * Deck building context, application. A project is its owner's alone: every use case takes the
 * signed-in player's id. None of them writes a deck. Not responsible for the shape of a request
 * (`project-request-schemas.ts`).
 *
 * @module deck/projects/deck-projects
 */
import { templateSlots } from "@/lib/deck/project-templates";
import type { SlotAddress } from "./deck-project";
import type { DeckProjectStore } from "./deck-project-store";
import type { ProjectCommanders } from "./project-commanders";
import type { ProjectDecks } from "./project-decks";
import {
  pinnedDeckIdsOf,
  projectViewOf,
  type ProjectSummary,
  type ProjectView,
} from "./project-view";
import {
  slotChanges,
  type SlotRefusal,
  type SlotRequest,
} from "./slot-changes";

/** What a request about a slot came to: the whole project, since one pin may change another slot. */
export type SlotOutcome =
  | { readonly kind: "decided"; readonly project: ProjectView }
  | ({ readonly kind: "refused" } & SlotRefusal);

/** The use cases. */
export interface DeckProjects {
  /** @returns the player's projects, the first created first, each with its progress */
  readonly list: (userId: string) => Promise<readonly ProjectSummary[]>;
  /** @returns null for a project the player does not have */
  readonly read: (userId: string, id: string) => Promise<ProjectView | null>;
  readonly create: DeckProjectStore["create"];
  readonly rename: DeckProjectStore["rename"];
  readonly remove: DeckProjectStore["remove"];
  readonly decide: (
    userId: string,
    slot: SlotAddress,
    request: SlotRequest
  ) => Promise<SlotOutcome>;
}

/** What the use cases need. */
export interface DeckProjectsPorts {
  readonly store: DeckProjectStore;
  readonly decks: ProjectDecks;
  readonly commanders: ProjectCommanders;
}

const refused = (why: SlotRefusal) => ({ kind: "refused", ...why }) as const;

export function makeDeckProjects({
  store,
  decks,
  commanders,
}: DeckProjectsPorts): DeckProjects {
  const changeFor = slotChanges({ decks, commanders });

  async function read(userId: string, id: string): Promise<ProjectView | null> {
    const project = await store.find(userId, id);
    if (project === null) return null;
    return projectViewOf(
      project,
      await decks.read(userId, pinnedDeckIdsOf([project]))
    );
  }

  return {
    async list(userId) {
      const projects = await store.list(userId);
      if (projects.length === 0) return [];
      const owned = await decks.read(userId, pinnedDeckIdsOf(projects));
      return projects.map((project) => {
        const { slots: _slots, ...summary } = projectViewOf(project, owned);
        return summary;
      });
    },
    read,
    create: store.create,
    rename: store.rename,
    remove: store.remove,

    async decide(userId, address, request) {
      // Asked first: somebody else's project must not cost a request to Scryfall.
      const project = await store.find(userId, address.projectId);
      const slot =
        project &&
        templateSlots(project.template).find(({ key }) => key === address.key);
      if (!slot) return refused({ why: "notFound" });

      const change = await changeFor(userId, slot, request);
      if ("why" in change) return refused(change);
      const outcome = await store.decide(userId, address, change);
      if (outcome !== "decided") return refused({ why: outcome });
      const view = await read(userId, address.projectId);
      return view === null
        ? refused({ why: "notFound" })
        : { kind: "decided", project: view };
    },
  };
}
