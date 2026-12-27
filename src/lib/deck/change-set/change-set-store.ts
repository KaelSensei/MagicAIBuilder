/**
 * The port a reviewed change set is applied and reverted through (I-58 slice 16).
 *
 * Deck building, application, types only. Implementations: `prismaChangeSetStore` in
 * `prisma-change-set-store.ts` (PostgreSQL) and `inMemoryChangeSetStore` in
 * `testing/in-memory-change-set-store.ts` (tests). Both pass the contract in
 * `testing/change-set-store-contract.ts`.
 *
 * Not responsible for: who may write (the routes check the deck's owner first), or which cards may
 * be applied.
 *
 * @module deck/change-set/change-set-store
 */
import type { StoredDeckCard } from "@/lib/deck/deck-repository-port";
import type { StoredStatsDeck } from "@/lib/deck/player-stats-rows";
import type { ChangeSet, ChangeSetEdit, ChangeSetKind } from "./change-set";
import type { RevertPlan } from "./revert-plan";

/** A deck with every row, whole, at one version. */
export interface ReviewedDeck extends StoredStatsDeck {
  /** Never newer than the rows, so a write that names it is refused when they moved in between. */
  readonly version: number;
  readonly cards: readonly StoredDeckCard[];
}

/** The snapshot that holds the deck as it was before a change set. */
export interface BeforeSnapshot {
  readonly id: string;
  readonly name: string;
}

/** One change set applied to a deck: the record a revert reads. */
export interface AppliedChangeSet extends ChangeSet {
  readonly id: string;
  readonly deckId: string;
  readonly kind: ChangeSetKind;
  readonly appliedAt: Date;
  /** The version the player reviewed; a deck takes one change set per version. */
  readonly reviewedVersion: number;
  /** The deck's version once the lines were in. */
  readonly appliedVersion: number;
  /** What was asked for, as a hash, by which a repeated request is recognised. */
  readonly inputsHash: string;
  /** Null once the player deleted it from the deck's History; a revert does not need it. */
  readonly beforeSnapshot: BeforeSnapshot | null;
  readonly revertedAt: Date | null;
}

/** A change set to apply, all of it or nothing. */
export interface ApplyCommand extends Pick<
  AppliedChangeSet,
  "deckId" | "kind" | "reviewedVersion" | "inputsHash" | "ruleVersion"
> {
  /** The name the deck is saved under before any row changes. */
  readonly snapshotName: string;
  readonly edit: ChangeSetEdit;
}

/** A revert, planned on the deck at `expectedVersion`. */
export interface RevertCommand {
  readonly deckId: string;
  readonly changeSetId: string;
  readonly expectedVersion: number;
  readonly plan: RevertPlan;
}

/**
 * Why a write stored nothing.
 *
 * - `stale`: the deck is no longer at the version named, or lacks a row the write names.
 * - `not-found`: no deck has this id.
 */
export type NothingWritten =
  { readonly kind: "stale" } | { readonly kind: "not-found" };

/** Where decks and their change sets are kept. */
export interface ChangeSetStore {
  /** @returns the deck, or null when no deck has this id */
  readonly readDeck: (deckId: string) => Promise<ReviewedDeck | null>;
  /**
   * In one unit of work: checks that the deck is at `reviewedVersion`, saves it as a snapshot,
   * writes the edit, moves the version by one and stores the record.
   *
   * @throws when the store fails; nothing is then stored, not even the snapshot
   */
  readonly apply: (
    command: ApplyCommand
  ) => Promise<
    | { readonly kind: "applied"; readonly changeSet: AppliedChangeSet }
    | NothingWritten
  >;
  /** @returns the change set, or null when this deck has none with this id */
  readonly find: (
    deckId: string,
    changeSetId: string
  ) => Promise<AppliedChangeSet | null>;
  /** @returns the change set applied to this version of the deck, or null */
  readonly findByReviewedVersion: (
    deckId: string,
    reviewedVersion: number
  ) => Promise<AppliedChangeSet | null>;
  /** @returns the deck's newest change set that is not reverted, or null */
  readonly newestApplied: (deckId: string) => Promise<AppliedChangeSet | null>;
  /**
   * In one unit of work: checks that the deck is at `expectedVersion`, writes the plan, moves the
   * version by one and dates the revert.
   *
   * @returns the deck's new version
   * @throws when the store fails or the change set is reverted already; nothing is then stored
   */
  readonly revert: (
    command: RevertCommand
  ) => Promise<
    { readonly kind: "reverted"; readonly version: number } | NothingWritten
  >;
}
