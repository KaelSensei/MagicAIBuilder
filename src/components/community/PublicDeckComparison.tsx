"use client";

import {
  DeckComparisonPanel,
  type DeckOption,
} from "@/components/deck/DeckComparisonPanel";
import type {
  ComparedDeck,
  LoadComparedDeck,
} from "@/components/deck/use-deck-comparison";
import { pathOnBuild } from "@/lib/deck/builds/build-path";

interface PublicDeckComparisonProps {
  readonly decks: readonly DeckOption[];
}

const loadPublicDeck: LoadComparedDeck = async (id, buildSlug) => {
  const response = await fetch(
    pathOnBuild(`/api/deck/${encodeURIComponent(id)}`, buildSlug)
  );
  if (!response.ok) throw new Error("Public deck unavailable");
  const deck: ComparedDeck = await response.json();
  return deck;
};

/** Compare two decks already exposed by the public commander discovery API. */
export function PublicDeckComparison({ decks }: PublicDeckComparisonProps) {
  if (decks.length < 2) return null;
  return <DeckComparisonPanel decks={decks} loadDeck={loadPublicDeck} />;
}
