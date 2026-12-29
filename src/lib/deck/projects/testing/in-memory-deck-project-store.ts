/**
 * Deck projects in memory: the fake of `DeckProjectStore`.
 *
 * @module deck/projects/testing/in-memory-deck-project-store
 */
import {
  MAX_PROJECTS,
  type DeckProject,
  type SlotChange,
  type SlotDecision,
} from "@/lib/deck/projects/deck-project";
import type { DeckProjectStore } from "@/lib/deck/projects/deck-project-store";

/** The fake, and what the database does to its rows. */
export interface InMemoryDeckProjectStore {
  readonly store: DeckProjectStore;
  readonly deleteAccount: (userId: string) => void;
  readonly deleteDeck: (deckId: string) => void;
}

function changed(slot: SlotDecision, change: SlotChange): SlotDecision {
  switch (change.kind) {
    case "pin": {
      const { pinnedDeckId: _before, ...rest } = slot;
      return change.deckId === null
        ? rest
        : { ...rest, pinnedDeckId: change.deckId };
    }
    case "plan": {
      const { plan: _before, ...rest } = slot;
      return change.plan === null ? rest : { ...rest, plan: change.plan };
    }
    case "skip":
      return { ...slot, skipped: change.skipped };
    default: {
      const unhandled: never = change;
      return unhandled;
    }
  }
}

const withoutPin = (
  decisions: readonly SlotDecision[],
  deckId: string
): readonly SlotDecision[] =>
  decisions.map((slot) =>
    slot.pinnedDeckId === deckId
      ? changed(slot, { kind: "pin", deckId: null })
      : slot
  );

const isDecided = ({ pinnedDeckId, plan, skipped }: SlotDecision) =>
  skipped || pinnedDeckId !== undefined || plan !== undefined;

/** The project after one decision. */
function decided(
  project: DeckProject,
  key: string,
  change: SlotChange
): DeckProject {
  const before =
    change.kind === "pin" && change.deckId !== null
      ? withoutPin(project.decisions, change.deckId)
      : project.decisions;
  const slot = before.find((decision) => decision.key === key);
  const decisions = [
    ...before.filter((decision) => decision !== slot),
    changed(slot ?? { key, skipped: false }, change),
  ].filter(isDecided);
  return { ...project, decisions };
}

/** @returns a store in which nobody has a project */
export function inMemoryDeckProjectStore(): InMemoryDeckProjectStore {
  const projects = new Map<string, readonly DeckProject[]>();
  const deletedDecks = new Set<string>();
  let created = 0;
  const of = (userId: string) => projects.get(userId) ?? [];
  const find = (userId: string, id: string) =>
    of(userId).find((project) => project.id === id) ?? null;
  const replace = (userId: string, next: DeckProject) =>
    projects.set(
      userId,
      of(userId).map((project) => (project.id === next.id ? next : project))
    );

  const store: DeckProjectStore = {
    list: async (userId) => of(userId),
    find: async (userId, id) => find(userId, id),
    async create(userId, { name, template }) {
      if (of(userId).length >= MAX_PROJECTS) return null;
      created += 1;
      const id = `project-${created}`;
      const project = { id, name, template, decisions: [] };
      projects.set(userId, [...of(userId), project]);
      return id;
    },
    async rename(userId, id, name) {
      const project = find(userId, id);
      if (project) replace(userId, { ...project, name });
      return project !== null;
    },
    async remove(userId, id) {
      projects.set(
        userId,
        of(userId).filter((project) => project.id !== id)
      );
    },
    async decide(userId, { projectId, key }, change) {
      const project = find(userId, projectId);
      if (project === null) return "notFound";
      if (
        change.kind === "pin" &&
        change.deckId !== null &&
        deletedDecks.has(change.deckId)
      ) {
        return "deckGone";
      }
      replace(userId, decided(project, key, change));
      return "decided";
    },
  };

  return {
    store,
    deleteAccount: (userId) => void projects.delete(userId),
    deleteDeck(deckId) {
      deletedDecks.add(deckId);
      for (const [userId, own] of projects) {
        projects.set(
          userId,
          own.map((project) => ({
            ...project,
            decisions: withoutPin(project.decisions, deckId).filter(isDecided),
          }))
        );
      }
    },
  };
}
