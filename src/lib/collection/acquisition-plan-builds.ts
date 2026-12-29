/**
 * A stored build as the acquisition plan reads it (I-55 8.1): a list of its own, sorted into the
 * command zone and the other cards as the main build is.
 *
 * Collection context, pure.
 *
 * @module collection/acquisition-plan-builds
 */
import { rowsInBuild } from "@/lib/deck/builds/build-copies";
import type { CountedBuild } from "@/lib/deck/builds/deck-build-store";
import {
  toAcquisitionPlanDeck,
  type AcquisitionPlanBuild,
  type AcquisitionPlanRow,
} from "./acquisition-plan";

/**
 * @param main - the deck's stored rows
 * @param build - one of its builds, as stored
 * @returns every card the build holds, the main build's included
 */
export function planBuildOf(
  main: readonly (AcquisitionPlanRow & {
    readonly scryfallId: string;
    readonly category: string;
  })[],
  { id, name, assembledSeparately, changes }: CountedBuild
): AcquisitionPlanBuild {
  const cards = rowsInBuild(main, changes).map((card) => ({
    id: card.scryfallId,
    ...card,
  }));
  return { ...toAcquisitionPlanDeck({ id, name, cards }), assembledSeparately };
}
