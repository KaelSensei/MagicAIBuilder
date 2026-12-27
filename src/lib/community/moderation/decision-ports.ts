/**
 * What hiding and restoring content need from the outside: the stored states
 * with their decisions, and the cached public reads.
 *
 * Community context, moderation. `prisma-decision-store.ts` implements the
 * store over Prisma, `decision-server.ts` wires it, and
 * `testing/decision-fakes.ts` stands in for it in tests (ADR 0005).
 *
 * @module community/moderation/decision-ports
 */
import type {
  DecisionAction,
  DecisionGround,
  DecisionOrigin,
  ModeratedTarget,
} from "./decision-contract";

interface DraftOf<Action extends DecisionAction> {
  readonly action: Action;
  readonly target: ModeratedTarget;
  /** Whose content it is; null when nobody owns it. */
  readonly authorId: string | null;
  readonly facts: string;
  readonly moderatorId: string;
}

/** A decision to carry out. */
export type DecisionDraft =
  | (DraftOf<"hide"> & {
      readonly ground: DecisionGround;
      readonly reportIds: readonly string[];
    })
  | DraftOf<"restore">;

/** A decision as stored, without the moderator, whom no reader is told. */
export interface StoredDecision {
  readonly id: string;
  readonly target: ModeratedTarget;
  readonly action: DecisionAction;
  readonly origin: DecisionOrigin;
  readonly ground: DecisionGround | null;
  readonly facts: string;
  readonly decidedAt: Date;
}

/** An item hidden now. */
export interface HiddenTarget {
  readonly target: ModeratedTarget;
  /** The last decision that hid it; null when its state was set by hand. */
  readonly hiddenBy: StoredDecision | null;
}

/**
 * The state of every item, and the decisions that changed it.
 *
 * Every method rejects with the store's own error when the store fails.
 */
export interface DecisionStore {
  /**
   * Puts the item in the state the action asks for, records the decision and
   * closes the given reports that wait on this item, all or nothing.
   *
   * An item already in that state keeps the decision it has and gets no second
   * one; the reports are closed all the same, since they were read.
   *
   * The origin is `report` when one of those reports came from someone other
   * than the moderator, else `ownReview`.
   *
   * @returns whether the state changed
   */
  apply(draft: DecisionDraft): Promise<boolean>;
  /** The items hidden now, the latest first, up to a bound the store chooses. */
  hiddenTargets(): Promise<readonly HiddenTarget[]>;
  /** The decisions about one author's content, the latest first, bounded too. */
  decisionsAbout(authorId: string): Promise<readonly StoredDecision[]>;
}

/** The public reads kept in a cache. */
export interface PublicContentCache {
  /** Makes the next public read see the current states. */
  purge(): void;
}
