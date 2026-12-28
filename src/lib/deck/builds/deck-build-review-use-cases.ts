/**
 * The review of a build whose main build moved (I-55 slice 6, requirements 4.4, 4.6, 4.8).
 *
 * Deck building, application, on the `DeckBuildStore` port. Each review is one unit of work, made
 * against the main build the player saw.
 *
 * Not responsible for: what a choice does to a build (`build-review.ts`).
 *
 * @module deck/builds/deck-build-review-use-cases
 */
import { reviewBuild, reviewFirst, type ReviewDecision } from "./build-review";
import type { DeckBuildStore, PlayerBuild } from "./deck-build-store";
import { reviewSnapshotName } from "./reviewed-main";

/** Decisions on the changes set aside, made against the main build of that fingerprint. */
export interface ReviewBuildRequest {
  readonly build: PlayerBuild;
  readonly decisions: readonly ReviewDecision[];
  readonly mainFingerprint: string;
}

/** Settles changes set aside, all the decisions or none (4.4). */
export const reviewDeckBuild = (
  { build, decisions, mainFingerprint: seen }: ReviewBuildRequest,
  store: Pick<DeckBuildStore, "editCards">
): ReturnType<DeckBuildStore["editCards"]> =>
  store.editCards(build, {
    mainFingerprint: seen,
    edit: (stored) => reviewBuild(stored, decisions),
  });

/** The main build of that fingerprint, as the player has just reviewed it. */
export interface MarkReviewedRequest {
  readonly build: PlayerBuild;
  readonly mainFingerprint: string;
  readonly reviewedAt: Date;
}

/** Records the main build the player reviewed the build against (4.6). */
export const markBuildReviewed = (
  { build, mainFingerprint: seen, reviewedAt }: MarkReviewedRequest,
  store: Pick<DeckBuildStore, "markReviewed">
): ReturnType<DeckBuildStore["markReviewed"]> =>
  store.markReviewed(build, {
    mainFingerprint: seen,
    refusal: reviewFirst,
    snapshotName: reviewSnapshotName(reviewedAt),
  });
