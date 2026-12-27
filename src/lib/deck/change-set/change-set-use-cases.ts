/**
 * Applying a reviewed change set, and taking it back (I-58 slice 16, requirements 7.3 to 7.5).
 *
 * Deck building, application, on the `ChangeSetStore` port. Both name the deck version the player
 * saw, so nothing is written on a deck they did not review. Both may be repeated: the same request
 * sent twice, by a double press or after a lost answer, writes once and answers twice.
 *
 * Not responsible for: which cards may be applied (each kind plans its own edit), the deck's owner
 * or the HTTP answers.
 *
 * @module deck/change-set/change-set-use-cases
 */
import type { ChangeSetEdit } from "./change-set";
import type {
  AppliedChangeSet,
  ApplyCommand,
  ChangeSetStore,
  NothingWritten,
  ReviewedDeck,
} from "./change-set-store";
import { planRevert, type RevertPlan } from "./revert-plan";

/** The rows to write, or why the kind of change refuses them. */
export type PlannedEdit<Refused> =
  { readonly kind: "ready"; readonly edit: ChangeSetEdit } | Refused;

/** Everything of an apply but the rows, which are planned on the deck once it is read. */
export interface ApplyRequest<Refused> extends Omit<ApplyCommand, "edit"> {
  readonly plan: (deck: ReviewedDeck) => Promise<PlannedEdit<Refused>>;
}

/**
 * How an apply ended; only `applied` wrote something.
 *
 * - `stale`: the deck is no longer the one reviewed.
 * - `not-found`: the deck was deleted since the caller checked its owner.
 */
export type ApplyResult<Refused> =
  | { readonly kind: "applied"; readonly changeSet: AppliedChangeSet }
  | NothingWritten
  | Refused;

/**
 * Applies a change set to the deck version the player reviewed: a snapshot, every line and the
 * record, or nothing.
 *
 * @returns the outcome; the first apply's own record when the same request comes again
 * @throws when the store fails
 */
export async function applyChangeSet<Refused extends { readonly kind: string }>(
  { plan, ...request }: ApplyRequest<Refused>,
  store: ChangeSetStore
): Promise<ApplyResult<Refused>> {
  const deck = await store.readDeck(request.deckId);
  if (deck === null) return { kind: "not-found" };
  if (deck.version !== request.reviewedVersion) {
    return sameRequestBefore(request, store);
  }
  const planned = await plan(deck);
  if (!isReady(planned)) return planned;
  const written = await store.apply({ ...request, edit: planned.edit });
  return written.kind === "stale" ? sameRequestBefore(request, store) : written;
}

const isReady = <Refused>(
  planned: PlannedEdit<Refused>
): planned is Extract<PlannedEdit<Refused>, { readonly edit: ChangeSetEdit }> =>
  typeof planned === "object" && planned !== null && "edit" in planned;

/** The deck moved on: because this very request was applied, or for another reason. */
async function sameRequestBefore(
  request: Omit<ApplyCommand, "edit">,
  store: ChangeSetStore
): Promise<
  | { readonly kind: "applied"; readonly changeSet: AppliedChangeSet }
  | { readonly kind: "stale" }
> {
  const before = await store.findByReviewedVersion(
    request.deckId,
    request.reviewedVersion
  );
  return before?.inputsHash === request.inputsHash && before.revertedAt === null
    ? { kind: "applied", changeSet: before }
    : { kind: "stale" };
}

/** What a revert would do to the deck at `version`, for the player to read before anything goes. */
export interface RevertPreview extends Pick<RevertPlan, "moves" | "kept"> {
  readonly version: number;
}

/** A revert, by the deck version the player last saw. */
export interface RevertRequest {
  readonly deckId: string;
  readonly changeSetId: string;
  readonly expectedVersion: number;
}

/**
 * How a revert ended; only `reverted` wrote something.
 *
 * - `reverted`: `kept` names the lines left as they are; empty when it was reverted already.
 * - `changed`: the deck moved past `expectedVersion`. The preview says what a revert does now, and
 *   which version to name to accept it.
 * - `not-found`: the deck or its change set is gone.
 */
export type RevertResult =
  | { readonly kind: "reverted"; readonly kept: RevertPlan["kept"] }
  | { readonly kind: "changed"; readonly preview: RevertPreview }
  | { readonly kind: "not-found" };

/**
 * Takes a change set back. An unchanged deck becomes exactly what it was; on a changed one, only the
 * lines are inverted and every later edit stays.
 *
 * @throws when the store fails
 */
export async function revertChangeSet(
  request: RevertRequest,
  store: ChangeSetStore
): Promise<RevertResult> {
  const { deckId, changeSetId, expectedVersion } = request;
  const changeSet = await store.find(deckId, changeSetId);
  if (changeSet === null) return { kind: "not-found" };
  if (changeSet.revertedAt !== null) return { kind: "reverted", kept: [] };
  const deck = await store.readDeck(deckId);
  if (deck === null) return { kind: "not-found" };

  const plan = planRevert(changeSet, deck);
  if (deck.version !== expectedVersion) {
    return { kind: "changed", preview: previewOf(plan, deck) };
  }
  const written = await store.revert({ ...request, plan });
  switch (written.kind) {
    case "reverted":
      return { kind: "reverted", kept: plan.kept };
    case "not-found":
      return written;
    case "stale":
      // Another write came in between: the next read meets another version, or the revert itself.
      return revertChangeSet(request, store);
    default: {
      const unknown: never = written;
      return unknown;
    }
  }
}

/** A change set that can still be taken back, and what that would do now. */
export interface RevertibleChangeSet {
  readonly changeSet: AppliedChangeSet;
  readonly preview: RevertPreview;
}

/**
 * The deck's newest change set, for a page opened after the one that applied it.
 *
 * @returns null when the deck has none, or when nothing of it is left to take back
 * @throws when the store fails
 */
export async function newestRevertible(
  deckId: string,
  store: ChangeSetStore
): Promise<RevertibleChangeSet | null> {
  const changeSet = await store.newestApplied(deckId);
  const deck = changeSet && (await store.readDeck(deckId));
  if (!deck) return null;
  const preview = previewOf(planRevert(changeSet, deck), deck);
  return preview.moves.length === 0 ? null : { changeSet, preview };
}

const previewOf = (
  { moves, kept }: RevertPlan,
  { version }: ReviewedDeck
): RevertPreview => ({ version, moves, kept });
