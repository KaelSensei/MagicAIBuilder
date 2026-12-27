/**
 * What the change set routes answer about one change set (I-58 slice 16).
 *
 * Deck building, HTTP edge. The stored lines stay on the server: the page reads copies by card name.
 *
 * @module api/change-set-answers
 */
import { copiesMoveOf } from "@/lib/deck/change-set/change-set";
import type { AppliedChangeSet } from "@/lib/deck/change-set/change-set-store";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";

/** Largest body the change set routes read: a hundred printing ids and six basics fit in it. */
export const MAX_CHANGE_SET_BYTES = 16 * 1024;

/** @param changeSet - the stored record */
export function changeSetAnswerOf(
  changeSet: AppliedChangeSet
): ChangeSetAnswer {
  const { id, kind, appliedAt, appliedVersion, beforeSnapshot, lines } =
    changeSet;
  return {
    id,
    kind,
    appliedAt: appliedAt.toISOString(),
    version: appliedVersion,
    snapshotName: beforeSnapshot?.name ?? null,
    lines: lines.map(copiesMoveOf),
  };
}
