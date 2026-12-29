/**
 * A public deck as a fork reads it on one of its shown builds (I-55 9.5): the build's resolved list
 * becomes the main build of the copy.
 *
 * Deck building, pure. The name, the description and the author stay the deck's. The deck's record
 * of its command zone is read again from the build's cards, whose commander may be another one.
 *
 * @module deck/builds/fork-of-build
 */
import type { ForkSourceDeck } from "@/lib/deck/fork";
import { commandZoneFieldsOf } from "./main-write";
import type { ResolvedShownBuild } from "./shown-build";

/** @returns the source, with the build's cards, command zone and bracket when it has one */
export function forkSourceOnBuild(
  source: ForkSourceDeck,
  { targetBracket, cards }: Pick<ResolvedShownBuild, "targetBracket" | "cards">
): ForkSourceDeck {
  return {
    ...source,
    ...commandZoneFieldsOf(cards),
    targetBracket: targetBracket ?? source.targetBracket,
    cards,
  };
}
