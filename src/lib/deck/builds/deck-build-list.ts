/**
 * The list of a deck's builds, each with what its owner has to look at (I-55 2.1, 4.3).
 *
 * Deck building, application, on the `DeckBuildStore` port.
 *
 * @module deck/builds/deck-build-list
 */
import { resolveBuild, type BuildChangeStatus } from "@/lib/deck/deck-build";
import { buildCardOf, buildListOf } from "./build-rows";
import type {
  BuildSummary,
  BuildWithChanges,
  DeckBuildStore,
  MainBuild,
  PlayerDeck,
} from "./deck-build-store";
import { mainFingerprint } from "./main-fingerprint";

/** A build in the list of a deck's builds. */
export interface ListedDeckBuild extends BuildSummary {
  /** Its changes that wait for the player's choice: with any, it needs a review (4.3). */
  readonly heldCount: number;
  /** Its changes the main build has too by now. */
  readonly absorbedCount: number;
  /** Kept beside the main build: its copies add to the deck's (8.2). */
  readonly assembledSeparately: boolean;
}

/** The builds of a deck, and the fingerprint the next creation has to name. */
export interface DeckBuildList {
  readonly mainFingerprint: string;
  readonly format: string;
  /** The main build's own brackets: the deck's. */
  readonly main: Pick<MainBuild, "targetBracket" | "manualBracket">;
  readonly builds: readonly ListedDeckBuild[];
}

/** @returns null when the player has no such deck */
export async function listDeckBuilds(
  { userId, deckId }: PlayerDeck,
  store: Pick<DeckBuildStore, "readWhole" | "separateBuilds">
): Promise<DeckBuildList | null> {
  const [[stored], marked] = await Promise.all([
    store.readWhole(userId, [deckId]),
    store.separateBuilds(userId, [deckId]),
  ]);
  if (!stored) return null;
  const { format, targetBracket, manualBracket, cards } = stored.main;
  const separate = new Set(marked);
  const main = buildListOf(cards.map(buildCardOf));
  const listed = ({ summary, changes }: BuildWithChanges): ListedDeckBuild => {
    const { statuses } = resolveBuild(
      main,
      changes.map(({ change }) => change)
    );
    const countOf = (wanted: BuildChangeStatus) =>
      statuses.filter(({ status }) => status === wanted).length;
    return {
      ...summary,
      heldCount: countOf("held"),
      absorbedCount: countOf("absorbed"),
      assembledSeparately: separate.has(summary.id),
    };
  };
  return {
    mainFingerprint: mainFingerprint(cards),
    format,
    main: { targetBracket, manualBracket },
    builds: stored.builds.map(listed),
  };
}
