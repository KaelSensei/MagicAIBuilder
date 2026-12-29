/**
 * In-memory fake of the change set port (ADR 0005). It passes the contract in
 * `change-set-store-contract.ts`, run by `change-set-store.test.ts`.
 *
 * One deck at a time. A write works on copies and stores them at the end, so a failure part way
 * leaves nothing behind. Each change set is dated one second after the one before.
 *
 * @module deck/change-set/testing/in-memory-change-set-store
 */
import type {
  DeckCardReprint,
  DeckCardResize,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
import { linesOfEdit, readChangeSet } from "@/lib/deck/change-set/change-set";
import type {
  AppliedChangeSet,
  ChangeSetStore,
  ReviewedDeck,
} from "@/lib/deck/change-set/change-set-store";

const FIRST_APPLY_AT = Date.parse("2026-12-27T09:00:00Z");

/** A snapshot as the fake keeps it. */
export interface FakeSnapshot {
  readonly id: string;
  readonly name: string;
  readonly cards: readonly StoredDeckCard[];
}

/** The fake, and what a test does behind its back. */
export interface InMemoryChangeSetStore extends ChangeSetStore {
  /** Edits the rows as another write would, which moves the version by one. */
  readonly editCards: (
    edit: (cards: readonly StoredDeckCard[]) => readonly StoredDeckCard[]
  ) => void;
  readonly snapshots: () => readonly FakeSnapshot[];
  /** Runs once, right before the next write checks the version: another tab gets in first. */
  readonly beforeNextWrite: (run: () => void) => void;
}

/** @param initial - the one deck it stores */
export function inMemoryChangeSetStore(
  initial: ReviewedDeck
): InMemoryChangeSetStore {
  let deck = initial;
  let snapshots: readonly FakeSnapshot[] = [];
  let applied: readonly AppliedChangeSet[] = [];
  let rowsAdded = 0;
  let interruption = () => {};

  /** Null when the write may go on. */
  const refusalOf = (deckId: string, expectedVersion: number) => {
    const run = interruption;
    interruption = () => {};
    run();
    if (deckId !== deck.id) return { kind: "not-found" } as const;
    return expectedVersion === deck.version
      ? null
      : ({ kind: "stale" } as const);
  };
  const holdsAll = (ids: readonly string[]) =>
    ids.every((id) => deck.cards.some((card) => card.id === id));
  const withChanges = (
    changes: readonly (DeckCardResize | DeckCardReprint)[]
  ) => {
    const byRow = new Map(
      changes.map(({ cardId, ...columns }) => [cardId, columns])
    );
    return (card: StoredDeckCard): StoredDeckCard => ({
      ...card,
      ...byRow.get(card.id),
    });
  };
  const findWhere = (isWanted: (changeSet: AppliedChangeSet) => boolean) =>
    Promise.resolve(applied.findLast(isWanted) ?? null);

  return {
    readDeck: (deckId) => Promise.resolve(deckId === deck.id ? deck : null),

    apply: async ({ edit, snapshotName, ...command }) => {
      const refusal = refusalOf(command.deckId, command.reviewedVersion);
      if (refusal) return refusal;
      const { removeCardIds, quantityChanges, addCards } = edit;
      const changes = [...quantityChanges, ...(edit.printingChanges ?? [])];
      const named = [...removeCardIds, ...changes.map(({ cardId }) => cardId)];
      if (!holdsAll(named)) return { kind: "stale" };

      const added = addCards.map((card): StoredDeckCard => {
        rowsAdded += 1;
        return {
          ...card,
          id: `added-${rowsAdded}`,
          deckId: deck.id,
          notes: card.notes ?? null,
        };
      });
      const lines = linesOfEdit(edit, { before: deck.cards, added });
      const snapshot = {
        id: `snapshot-${snapshots.length + 1}`,
        name: snapshotName,
        cards: deck.cards,
      };
      const changeSet: AppliedChangeSet = {
        ...command,
        // Through JSON, as the column keeps it.
        ...readChangeSet(
          JSON.parse(
            JSON.stringify({ ruleVersion: command.ruleVersion, lines })
          )
        ),
        id: `change-set-${applied.length + 1}`,
        appliedAt: new Date(FIRST_APPLY_AT + applied.length * 1000),
        appliedVersion: deck.version + 1,
        beforeSnapshot: { id: snapshot.id, name: snapshot.name },
        revertedAt: null,
      };
      deck = {
        ...deck,
        version: deck.version + 1,
        cards: [
          ...deck.cards
            .filter(({ id }) => !removeCardIds.includes(id))
            .map(withChanges(changes)),
          ...added,
        ],
      };
      snapshots = [...snapshots, snapshot];
      applied = [...applied, changeSet];
      return { kind: "applied", changeSet };
    },

    find: (deckId, id) =>
      findWhere((one) => one.deckId === deckId && one.id === id),
    findByReviewedVersion: (deckId, version) =>
      findWhere(
        (one) => one.deckId === deckId && one.reviewedVersion === version
      ),
    newestApplied: (deckId) =>
      findWhere((one) => one.deckId === deckId && one.revertedAt === null),

    revert: async ({ deckId, changeSetId, expectedVersion, plan }) => {
      const refusal = refusalOf(deckId, expectedVersion);
      if (refusal) return refusal;
      const { removeCardIds, returningRows } = plan;
      const changes = [...plan.quantityChanges, ...plan.printingChanges];
      const isLive = applied.some(
        ({ id, revertedAt }) => id === changeSetId && revertedAt === null
      );
      if (!isLive) throw new Error("No change set to revert");
      const named = [...removeCardIds, ...changes.map(({ cardId }) => cardId)];
      if (!holdsAll(named)) return { kind: "stale" };

      deck = {
        ...deck,
        version: deck.version + 1,
        cards: [
          ...deck.cards
            .filter(({ id }) => !removeCardIds.includes(id))
            .map(withChanges(changes)),
          ...returningRows,
        ],
      };
      applied = applied.map((one) =>
        one.id === changeSetId ? { ...one, revertedAt: new Date() } : one
      );
      return { kind: "reverted", version: deck.version };
    },

    editCards: (edit) => {
      deck = { ...deck, version: deck.version + 1, cards: edit(deck.cards) };
    },
    snapshots: () => snapshots,
    beforeNextWrite: (run) => {
      interruption = run;
    },
  };
}
