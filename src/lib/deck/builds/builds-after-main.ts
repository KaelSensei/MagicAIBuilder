/**
 * What a change of the main build does to each build, before the player makes it (I-55 5.2, 5.4):
 * the lines that change, and the changes that would wait for a review or say nothing any more.
 *
 * Deck building, pure: computed in the browser, for a promotion and for the restore of a snapshot.
 *
 * Not responsible for: the bracket and the legality of each list (`build-figures.ts`), or the
 * notice after a change already made (`main-change-notice.ts`).
 *
 * @module deck/builds/builds-after-main
 */
import { placeOf } from "./build-edit";
import {
  differenceBetween,
  differenceCount,
  type ListDifference,
} from "./build-difference";
import type { BuildCard } from "./build-rows";
import {
  buildView,
  cardsOfView,
  type AbsorbedChange,
  type HeldChange,
} from "./build-view";
import type { DeckBuildCards } from "./deck-build-cards";

/** The main build before and after a change, and the builds that follow it. */
export interface MainBeforeAndAfter {
  readonly before: readonly BuildCard[];
  readonly after: readonly BuildCard[];
  readonly builds: DeckBuildCards["builds"];
}

/** One build before and after the change of the main build. */
export interface BuildAfterMain {
  readonly id: string;
  readonly name: string;
  readonly targetBracket: number | null;
  /** Every card it holds now. */
  readonly before: readonly BuildCard[];
  /** Every card it would hold. */
  readonly after: readonly BuildCard[];
  readonly difference: ListDifference;
  /** The changes that apply now and would be set aside. */
  readonly held: readonly HeldChange[];
  /** The changes that say something now and would not any more. */
  readonly absorbed: readonly AbsorbedChange[];
  /** Whether there is anything to tell. */
  readonly isChanged: boolean;
}

/** @returns every build, in the order given */
export const buildsAfterMain = ({
  before,
  after,
  builds,
}: MainBeforeAndAfter): readonly BuildAfterMain[] =>
  builds.map(({ id, name, targetBracket, changes }) => {
    const was = buildView({ main: before, changes });
    const is = buildView({ main: after, changes });
    const cards = { before: cardsOfView(was), after: cardsOfView(is) };
    const difference = differenceBetween(cards.before, cards.after);
    const held = newIn(is.held, was.held);
    const absorbed = newIn(is.absorbed, was.absorbed);
    return {
      id,
      name,
      targetBracket,
      ...cards,
      difference,
      held,
      absorbed,
      isChanged:
        differenceCount(difference) + held.length + absorbed.length > 0,
    };
  });

/** What the second list is about and the first one is not. */
function newIn<Change extends HeldChange | AbsorbedChange>(
  after: readonly Change[],
  before: readonly Change[]
): readonly Change[] {
  const known = new Set(before.map(placeOf));
  return after.filter((change) => !known.has(placeOf(change)));
}
