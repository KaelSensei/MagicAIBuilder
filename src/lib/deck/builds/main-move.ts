/**
 * Moving the main build from one of its builds: promoting chosen changes, taking a promotion back,
 * and "Make this the main build" (I-55 5.1, 5.3).
 *
 * Deck building, pure and safe in the browser: the page previews a move with the function the
 * server stores it with. What holds after a move:
 * - a promotion, or its undo, leaves the list of the build it comes from as it was; the other
 *   builds are not rewritten, so they follow the main build as after any change of it (4.1, 5.2);
 * - "Make this the main build" leaves the list of every build as it was.
 *
 * Not responsible for: the deck's rows (`main-write.ts`), or what the other builds become after a
 * promotion (`builds-after-main.ts`).
 *
 * @module deck/builds/main-move
 */
import {
  resolveBuild,
  sameCard,
  sameLineState,
  type BuildChange,
  type LineState,
} from "@/lib/deck/deck-build";
import {
  placeOf,
  type BuildPlace,
  type RefusedEdit,
  type SingleBuildEdit,
} from "./build-edit";
import { editBuild } from "./build-edits";
import { MAX_BUILDS_PER_DECK, MAX_CHANGES_PER_BUILD } from "./build-limits";
import { reviewFirst } from "./build-review";
import {
  buildListOf,
  changesBetween,
  type BuildCard,
  type BuildChangeWithCard,
} from "./build-rows";
import {
  buildView,
  cardsOfView,
  changesThatStand,
  mainLines,
} from "./build-view";

/** One build among the deck's. */
export interface ListedBuild {
  readonly id: string;
  readonly name: string;
  readonly changes: readonly BuildChangeWithCard[];
}

/** Every list of a deck. */
export interface DeckLists {
  readonly format: string;
  readonly main: readonly BuildCard[];
  readonly builds: readonly ListedBuild[];
}

/** What a move writes. */
export interface MainMove {
  /** The changes of the main build itself, each made against it as it is before the move. */
  readonly changes: readonly BuildChangeWithCard[];
  /** The main build after them. */
  readonly main: readonly BuildCard[];
  /** The builds whose changes are written anew; the others keep theirs. */
  readonly builds: readonly Pick<ListedBuild, "id" | "changes">[];
}

/** A promotion or its undo: the move, or why there is none. */
export type PromotionResult =
  | { readonly kind: "moved"; readonly move: MainMove }
  | ({ readonly kind: "refused" } & RefusedEdit)
  | { readonly kind: "no-change" };

/**
 * Why a build cannot become the main one:
 * - `review-first`: these builds keep changes aside that would be lost (4.4);
 * - `too-many-changes`: these builds would have more changes than a build may;
 * - `too-many-builds`: there is no room for the build that keeps the old main build;
 * - `no-change`: the build has the main build's cards.
 */
export type MainFromBuildRefusal =
  | {
      readonly kind: "review-first" | "too-many-changes";
      /** Their names. */
      readonly builds: readonly string[];
    }
  | { readonly kind: "too-many-builds" | "no-change" };

/** The move, and the changes of the build that keeps the old main build; or why there is none. */
export type MainFromBuildResult =
  | {
      readonly kind: "moved";
      readonly move: MainMove;
      readonly previous: readonly BuildChangeWithCard[];
    }
  | MainFromBuildRefusal;

const NO_CHANGE = { kind: "no-change" } as const;

/** Every card a build holds. */
const cardsOf = (
  main: readonly BuildCard[],
  changes: readonly BuildChangeWithCard[]
): readonly BuildCard[] => cardsOfView(buildView({ main, changes }));

/** Gives each change its place in the build, and drops what the main build has as well. */
function numbered(
  { format }: DeckLists,
  main: readonly BuildCard[],
  changes: readonly BuildChangeWithCard[]
): readonly BuildChangeWithCard[] {
  const edited = editBuild({ format, main, changes }, []);
  return edited.kind === "edited" ? edited.changes : changes;
}

const editMaking = ({ change, card }: BuildChangeWithCard): SingleBuildEdit =>
  change.target === "commandSlot"
    ? { kind: "setSlot", slot: change.slot, card }
    : {
        kind: "setLine",
        name: change.name,
        zone: change.zone,
        quantity: change.value?.quantity ?? 0,
        card,
      };

/**
 * Applies chosen changes of a build to the main build and takes them out of the build, all of them
 * or none. The main build they leave is held to the deck's rules, as any edit of it is.
 *
 * @param places - the lines and slots of the changes; one the build does not change is passed over
 */
export function promotion(
  lists: DeckLists,
  buildId: string,
  places: readonly BuildPlace[]
): PromotionResult {
  const build = lists.builds.find(({ id }) => id === buildId);
  if (!build) return NO_CHANGE;
  const { format, main } = lists;
  const stored = { main, changes: build.changes };
  const held = reviewFirst(stored);
  if (held) return { kind: "refused", ...held };

  const chosen = new Set(places.map(placeOf));
  const standing = changesThatStand(stored);
  const made = standing.filter(({ change }) => chosen.has(placeOf(change)));
  if (made.length === 0) return NO_CHANGE;

  const result = editBuild({ format, main, changes: [] }, [
    { kind: "together", edits: made.map(editMaking) },
  ]);
  if (result.kind === "refused") return result;
  const { changes } = result;
  const after = cardsOf(main, changes);
  const left = standing.filter((change) => !made.includes(change));
  return {
    kind: "moved",
    move: {
      changes,
      main: after,
      builds: [{ id: build.id, changes: numbered(lists, after, left) }],
    },
  };
}

/**
 * Puts the main build of before a promotion back; the changes promoted are the build's again.
 *
 * @param before - every card of the main build before the promotion
 */
export function promotionUndone(
  { main, builds }: DeckLists,
  buildId: string,
  before: readonly BuildCard[]
): PromotionResult {
  const build = builds.find(({ id }) => id === buildId);
  if (!build) return NO_CHANGE;
  const held = reviewFirst({ main, changes: build.changes });
  if (held) return { kind: "refused", ...held };
  const wanted = cardsOf(main, build.changes);
  return {
    kind: "moved",
    move: {
      changes: changesBetween(main, before),
      main: before,
      builds: [{ id: build.id, changes: changesBetween(before, wanted) }],
    },
  };
}

/** Makes a build's list the main build, and records every other build again so that none moves. */
export function mainFromBuild(
  lists: DeckLists,
  buildId: string
): MainFromBuildResult {
  const { main, builds } = lists;
  const build = builds.find(({ id }) => id === buildId);
  if (!build) return NO_CHANGE;
  if (reviewFirst({ main, changes: build.changes })) {
    return { kind: "review-first", builds: [build.name] };
  }
  const after = cardsOf(main, build.changes);
  const changes = changesBetween(main, after);
  if (changes.length === 0) return NO_CHANGE;
  if (builds.length >= MAX_BUILDS_PER_DECK) return { kind: "too-many-builds" };

  const others = builds
    .filter((other) => other !== build)
    .map((other) => ({
      ...other,
      changes: rebased(lists, after, other.changes),
    }));
  const toReview = others.flatMap(({ name, changes: kept }) =>
    kept === null ? [name] : []
  );
  if (toReview.length > 0) return { kind: "review-first", builds: toReview };
  const rewritten = others.flatMap(({ id, name, changes: kept }) =>
    kept === null ? [] : [{ id, name, changes: kept }]
  );
  const tooLong = rewritten.filter(
    ({ changes: kept }) => kept.length > MAX_CHANGES_PER_BUILD
  );
  if (tooLong.length > 0) {
    return {
      kind: "too-many-changes",
      builds: tooLong.map(({ name }) => name),
    };
  }
  return {
    kind: "moved",
    move: {
      changes,
      main: after,
      builds: [
        { id: build.id, changes: [] },
        ...rewritten.map(({ id, changes: kept }) => ({ id, changes: kept })),
      ],
    },
    previous: changesBetween(after, main),
  };
}

/**
 * A build's changes against another main build, for the same list.
 *
 * A change set aside shows the main build's value. It stays set aside where the main build does not
 * move. Where it does, the build would need a change of its own there to keep its list, and the
 * player's would be lost without a word.
 *
 * @returns null when the player has to review the build first
 */
function rebased(
  lists: DeckLists,
  after: readonly BuildCard[],
  changes: readonly BuildChangeWithCard[]
): readonly BuildChangeWithCard[] | null {
  const { main } = lists;
  const held = new Set<BuildChange>(
    resolveBuild(
      buildListOf(main),
      changes.map(({ change }) => change)
    ).statuses.flatMap(({ change, status }) =>
      status === "held" ? [change] : []
    )
  );
  const aside = changes.filter(({ change }) => held.has(change));
  if (aside.some(({ change }) => !isSameAt(change, main, after))) return null;
  return numbered(lists, after, [
    ...changesBetween(after, cardsOf(main, changes)),
    ...aside,
  ]);
}

/** Whether two lists hold the same where a change is. */
function isSameAt(
  change: BuildChange,
  left: readonly BuildCard[],
  right: readonly BuildCard[]
): boolean {
  if (change.target === "commandSlot") {
    const nameIn = (cards: readonly BuildCard[]) =>
      buildListOf(cards).commandZone[change.slot];
    return sameCard(nameIn(left), nameIn(right));
  }
  const stateIn = (cards: readonly BuildCard[]): LineState | null => {
    const line = mainLines(cards).get(placeOf(change));
    return line ? { quantity: line.quantity, printing: line.scryfallId } : null;
  };
  return sameLineState(stateIn(left), stateIn(right));
}
