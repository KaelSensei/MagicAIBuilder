/**
 * What the browser is told of a change set: the contract between the routes under
 * `/api/decks/[id]/change-sets` and their client (`lib/db/change-set-api.ts`).
 *
 * Deck building, types only.
 *
 * @module deck/change-set/change-set-answer
 */
import type { ChangeSetKind, CopiesMove } from "./change-set";
import type { RevertPreview } from "./change-set-use-cases";

/** One applied change set. */
export interface ChangeSetAnswer {
  readonly id: string;
  readonly kind: ChangeSetKind;
  /** ISO 8601, UTC. */
  readonly appliedAt: string;
  /** The deck's version once the lines were in. */
  readonly version: number;
  /** The saved version of the deck before; null once the player deleted it. */
  readonly snapshotName: string | null;
  readonly lines: readonly CopiesMove[];
}

/** The deck's newest change set that can be taken back, and what that would do now. */
export interface RevertibleAnswer {
  readonly changeSet: ChangeSetAnswer;
  readonly preview: RevertPreview;
}

/** Body of `GET /api/decks/[id]/change-sets`. */
export interface NewestChangeSetAnswer {
  readonly newest: RevertibleAnswer | null;
}
