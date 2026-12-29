/**
 * What every `DeckProjectStore` must do, as cases any adapter's test file runs (ADR 0005).
 *
 * @module deck/projects/testing/deck-project-store-contract
 */
import { expect } from "vitest";
import {
  MAX_PROJECTS,
  type CommanderPlan,
} from "@/lib/deck/projects/deck-project";
import type { DeckProjectStore } from "@/lib/deck/projects/deck-project-store";

/** A store under test, with a way to fill it. */
export interface DeckProjectStoreHarness {
  readonly store: DeckProjectStore;
  /** @returns the id of a new account */
  readonly seedAccount: () => Promise<string>;
  readonly deleteAccount: (userId: string) => Promise<void>;
  /** @returns the id of a new deck of this account */
  readonly seedDeck: (userId: string) => Promise<string>;
  readonly deleteDeck: (deckId: string) => Promise<void>;
}

/** One promise of the port. */
export interface DeckProjectStoreCase {
  readonly name: string;
  readonly run: (harness: DeckProjectStoreHarness) => Promise<void>;
}

const PLAN: CommanderPlan = {
  commanderOracleId: "oracle-talrand",
  commanderName: "Talrand, Sky Summoner",
  note: "counterspells",
};

/** Gives a player a project, and fails when the store refuses it. */
async function aProject(
  store: DeckProjectStore,
  userId: string,
  name = "One of each"
): Promise<string> {
  const id = await store.create(userId, { name, template: "identities32" });
  if (id === null) throw new Error("the project was refused");
  return id;
}

/** What is decided in a project, by slot. */
async function decisionsOf(
  store: DeckProjectStore,
  userId: string,
  id: string
) {
  const project = await store.find(userId, id);
  return Object.fromEntries(
    (project?.decisions ?? []).map(({ key, ...decision }) => [key, decision])
  );
}

/** The cases every adapter runs. */
export const DECK_PROJECT_STORE_CASES: readonly DeckProjectStoreCase[] = [
  {
    name: "keeps a project for its owner alone, the first created first",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      expect(await store.list(ana)).toEqual([]);

      const first = await aProject(store, ana, "First");
      const second = await store.create(ana, {
        name: "Second",
        template: "pairs10",
      });

      expect(await store.list(ana)).toEqual([
        {
          id: first,
          name: "First",
          template: "identities32",
          decisions: [],
        },
        { id: second, name: "Second", template: "pairs10", decisions: [] },
      ]);
      expect((await store.find(ana, first))?.name).toBe("First");
      expect(await store.find(bo, first)).toBeNull();
      expect(await store.list(bo)).toEqual([]);
    },
  },
  {
    name: "refuses one project more than the maximum, even asked at once",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      for (let nth = 1; nth < MAX_PROJECTS; nth += 1)
        await aProject(store, ana);

      const last = await Promise.all(
        ["One", "Two"].map((name) =>
          store.create(ana, { name, template: "pairs10" })
        )
      );

      expect(last.filter((id) => id !== null)).toHaveLength(1);
      expect(await store.list(ana)).toHaveLength(MAX_PROJECTS);
      expect(
        await store.create(bo, { name: "Bo", template: "pairs10" })
      ).toEqual(expect.any(String));
    },
  },
  {
    name: "renames and removes a project, and never another player's",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const id = await aProject(store, ana);
      const other = await aProject(store, ana, "Other");

      expect(await store.rename(bo, id, "Taken")).toBe(false);
      await store.remove(bo, id);
      expect((await store.find(ana, id))?.name).toBe("One of each");

      expect(await store.rename(ana, id, "Thirty-two")).toBe(true);
      expect((await store.find(ana, id))?.name).toBe("Thirty-two");
      await store.remove(ana, id);
      await store.remove(ana, id);
      expect(await store.rename(ana, id, "Gone")).toBe(false);
      expect((await store.list(ana)).map((project) => project.id)).toEqual([
        other,
      ]);
    },
  },
  {
    name: "keeps each decision of a slot apart, and forgets a slot left without any",
    run: async ({ store, seedAccount, seedDeck }) => {
      const ana = await seedAccount();
      const deck = await seedDeck(ana);
      const id = await aProject(store, ana);
      const decide = (change: Parameters<DeckProjectStore["decide"]>[2]) =>
        store.decide(ana, { projectId: id, key: "WU" }, change);

      expect(await decide({ kind: "pin", deckId: deck })).toBe("decided");
      expect(await decide({ kind: "plan", plan: PLAN })).toBe("decided");
      expect(await decide({ kind: "skip", skipped: true })).toBe("decided");
      await store.decide(
        ana,
        { projectId: id, key: "C" },
        { kind: "skip", skipped: true }
      );
      expect(await decisionsOf(store, ana, id)).toEqual({
        WU: { pinnedDeckId: deck, plan: PLAN, skipped: true },
        C: { skipped: true },
      });

      const { note: _note, ...bare } = PLAN;
      await decide({ kind: "plan", plan: bare });
      await decide({ kind: "skip", skipped: false });
      expect(await decisionsOf(store, ana, id)).toEqual({
        WU: { pinnedDeckId: deck, plan: bare, skipped: false },
        C: { skipped: true },
      });

      await decide({ kind: "pin", deckId: null });
      await decide({ kind: "plan", plan: null });
      expect(await decisionsOf(store, ana, id)).toEqual({
        C: { skipped: true },
      });
      // Nothing to take back: no decision is made of it either.
      expect(await decide({ kind: "skip", skipped: false })).toBe("decided");
      expect(await decisionsOf(store, ana, id)).toEqual({
        C: { skipped: true },
      });
    },
  },
  {
    name: "decides nothing in another player's project, nor in one that is gone",
    run: async ({ store, seedAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const id = await aProject(store, ana);
      const skip = { kind: "skip", skipped: true } as const;

      expect(await store.decide(bo, { projectId: id, key: "WU" }, skip)).toBe(
        "notFound"
      );
      expect(
        await store.decide(ana, { projectId: "never-was", key: "WU" }, skip)
      ).toBe("notFound");
      expect(await decisionsOf(store, ana, id)).toEqual({});
    },
  },
  {
    name: "lets a deck stand in one slot of a project, and in several projects",
    run: async ({ store, seedAccount, seedDeck }) => {
      const ana = await seedAccount();
      const deck = await seedDeck(ana);
      const [id, other] = [
        await aProject(store, ana),
        await aProject(store, ana, "Other"),
      ];
      const pin = { kind: "pin", deckId: deck } as const;

      await store.decide(ana, { projectId: other, key: "WU" }, pin);
      await store.decide(ana, { projectId: id, key: "WU" }, pin);
      await store.decide(ana, { projectId: id, key: "UB" }, pin);

      expect(await decisionsOf(store, ana, id)).toEqual({
        UB: { pinnedDeckId: deck, skipped: false },
      });
      expect(await decisionsOf(store, ana, other)).toEqual({
        WU: { pinnedDeckId: deck, skipped: false },
      });
    },
  },
  {
    name: "empties the slot of a deleted deck and nothing else, and takes no deck that is gone",
    run: async ({ store, seedAccount, seedDeck, deleteDeck }) => {
      const ana = await seedAccount();
      const deck = await seedDeck(ana);
      const alone = await seedDeck(ana);
      const kept = await seedDeck(ana);
      const id = await aProject(store, ana);
      await store.decide(
        ana,
        { projectId: id, key: "WU" },
        { kind: "pin", deckId: deck }
      );
      await store.decide(
        ana,
        { projectId: id, key: "WU" },
        { kind: "plan", plan: PLAN }
      );
      await store.decide(
        ana,
        { projectId: id, key: "UB" },
        { kind: "pin", deckId: kept }
      );
      await store.decide(
        ana,
        { projectId: id, key: "BR" },
        { kind: "pin", deckId: alone }
      );

      await deleteDeck(deck);
      await deleteDeck(alone);

      expect(await decisionsOf(store, ana, id)).toEqual({
        WU: { plan: PLAN, skipped: false },
        UB: { pinnedDeckId: kept, skipped: false },
      });
      expect(
        await store.decide(
          ana,
          { projectId: id, key: "WU" },
          { kind: "pin", deckId: deck }
        )
      ).toBe("deckGone");
    },
  },
  {
    name: "leaves with the account, and with no other",
    run: async ({ store, seedAccount, deleteAccount }) => {
      const [ana, bo] = [await seedAccount(), await seedAccount()];
      const id = await aProject(store, ana);
      await store.decide(
        ana,
        { projectId: id, key: "WU" },
        { kind: "skip", skipped: true }
      );
      await aProject(store, bo);

      await deleteAccount(ana);

      expect(await store.list(ana)).toEqual([]);
      expect(await store.list(bo)).toHaveLength(1);
    },
  },
];
