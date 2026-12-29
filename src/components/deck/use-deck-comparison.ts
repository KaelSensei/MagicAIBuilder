"use client";
/**
 * The two decks a player compares, each on its main build or on one its owner shows (I-08, I-55 9.6).
 *
 * The builds of a deck are known once it was read: the lists of decks do not carry them, so that a
 * build hidden by its owner is in no cached list.
 *
 * Deck analysis (ui), for `DeckComparisonPanel`.
 *
 * @module deck/use-deck-comparison
 */
import { useRef, useState } from "react";
import type { ShownBuildChoice } from "@/lib/deck/builds/shown-build-head";
import {
  compareDeckCards,
  compareDeckProfiles,
  type ComparableDeckProfileCard,
  type DeckCardComparison,
  type DeckProfileComparison,
} from "@/lib/deck/comparison";

/** A deck as the comparison reads it. */
export interface ComparedDeck {
  readonly cards: readonly ComparableDeckProfileCard[];
  /** The builds that can be compared in its place; left out when there is none. */
  readonly builds?: readonly ShownBuildChoice[];
}

/** Reads a deck on its main build, or on the build at this address. */
export type LoadComparedDeck = (
  id: string,
  buildSlug?: string
) => Promise<ComparedDeck>;

/** One side of the comparison. */
export interface ComparedSide {
  readonly deckId: string;
  /** Empty for the main build. */
  readonly buildSlug: string;
}

/** What the comparison found. */
export interface DeckComparisonResult {
  readonly cards: DeckCardComparison;
  readonly profile: DeckProfileComparison;
}

type Sides = readonly [ComparedSide, ComparedSide];
type KnownBuilds = Readonly<Record<string, readonly ShownBuildChoice[]>>;

const onMain = (deckId = ""): ComparedSide => ({ deckId, buildSlug: "" });

/**
 * Holds the choice and compares on request; an answer that arrives after the choice changed is
 * dropped.
 *
 * @param deckIds - the decks to choose from; the first two are chosen to begin with
 */
export function useDeckComparison(
  deckIds: readonly string[],
  loadDeck: LoadComparedDeck
) {
  const [sides, setSides] = useState<Sides>([
    onMain(deckIds[0]),
    onMain(deckIds[1]),
  ]);
  const [builds, setBuilds] = useState<KnownBuilds>({});
  const [comparison, setComparison] = useState<DeckComparisonResult | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const requestId = useRef(0);

  const [left, right] = sides;
  const canCompare =
    left.deckId !== "" &&
    right.deckId !== "" &&
    (left.deckId !== right.deckId || left.buildSlug !== right.buildSlug);

  const choose = (chosen: Sides) => {
    requestId.current++;
    setSides(chosen);
    setComparison(null);
    setHasError(false);
    setIsLoading(false);
  };

  const compare = async (): Promise<void> => {
    if (!canCompare) return;
    const currentRequestId = ++requestId.current;
    const isCurrent = () => currentRequestId === requestId.current;
    const load = ({ deckId, buildSlug }: ComparedSide) =>
      buildSlug ? loadDeck(deckId, buildSlug) : loadDeck(deckId);
    setIsLoading(true);
    setHasError(false);
    try {
      const [first, second] = await Promise.all([load(left), load(right)]);
      if (!isCurrent()) return;
      setBuilds((known) => ({
        ...known,
        [left.deckId]: first.builds ?? [],
        [right.deckId]: second.builds ?? [],
      }));
      setComparison({
        cards: compareDeckCards(first.cards, second.cards),
        profile: compareDeckProfiles(first.cards, second.cards),
      });
    } catch {
      if (!isCurrent()) return;
      setHasError(true);
      setComparison(null);
      // The build may be hidden by now: another try compares the main builds.
      setBuilds({});
      setSides([onMain(left.deckId), onMain(right.deckId)]);
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  };

  return {
    sides,
    buildsOf: (deckId: string) => builds[deckId] ?? [],
    comparison,
    isLoading,
    hasError,
    canCompare,
    chooseFirst: (side: ComparedSide) => choose([side, right]),
    chooseSecond: (side: ComparedSide) => choose([left, side]),
    compare,
  };
}
