"use client";
/**
 * What the player does with the AI's answer in the suggestions panel: which cards they see, which
 * they pick, and the change the picks make to the deck as it now stands.
 *
 * AI copilot (ui), loaded with the suggestions panel. A card the rules refuse is in no pick, no
 * count and no preview, whatever was pressed before the deck changed (I-02 slice 4).
 *
 * @module components/deck/use-suggestion-picks
 */
import { useMemo, useState } from "react";
import {
  buildSuggestionDiff,
  filterSuggestionsByPriority,
  toggleSuggestionSelection,
  type SuggestionPriorityFilter,
} from "@/lib/ai/suggestion-review";
import {
  judgeSuggestions,
  type JudgingDeck,
} from "@/lib/ai/suggestion-standing";
import type { AISuggestionResult } from "@/lib/ai/suggestion-types";

const NONE_PICKED: ReadonlySet<string> = new Set();

interface AnswerOnScreen {
  readonly result: AISuggestionResult | null;
  /** The deck on screen; null when it is not known, and then the answer alone is read. */
  readonly deck: JudgingDeck | null;
  readonly currentCardNames: readonly string[];
  readonly ignoredSuggestions: ReadonlySet<string> | undefined;
  readonly onAddCard: (cardName: string) => void;
  readonly onRemoveCard: (cardName: string) => void;
}

/** The answer as the panel shows it, the player's picks, and what applies them. */
export function useSuggestionPicks({
  result,
  deck,
  currentCardNames,
  ignoredSuggestions,
  onAddCard,
  onRemoveCard,
}: AnswerOnScreen) {
  const [addedCards, setAddedCards] = useState(NONE_PICKED);
  const [removedCards, setRemovedCards] = useState(NONE_PICKED);
  const [priorityFilter, setPriorityFilter] =
    useState<SuggestionPriorityFilter>("all");
  const [showIgnored, setShowIgnored] = useState(false);

  const judged = useMemo(
    () => judgeSuggestions(result?.suggestions ?? [], deck),
    [result?.suggestions, deck]
  );
  const { visible, refused } = useMemo(() => {
    const isShown = ({ name }: { readonly name: string }) =>
      showIgnored || !ignoredSuggestions?.has(name);
    return {
      visible: filterSuggestionsByPriority(
        judged.offered.filter(isShown),
        priorityFilter
      ),
      // Nothing to choose among them, so the priority kept does not hide them.
      refused: judged.refused.filter(isShown),
    };
  }, [ignoredSuggestions, priorityFilter, judged, showIgnored]);

  const pendingDiff = useMemo(() => {
    const picked = [...addedCards].filter((name) => judged.addable.has(name));
    const diff = buildSuggestionDiff(
      currentCardNames,
      picked,
      (result?.removals ?? []).filter(({ name }) => removedCards.has(name))
    );
    // Judged against the deck, a card it already holds, such as a basic land, is one it has room
    // for (CR 903.5b); without the deck, a card it holds is taken to be one too many.
    return deck === null ? diff : { ...diff, additions: picked };
  }, [
    addedCards,
    currentCardNames,
    deck,
    judged,
    removedCards,
    result?.removals,
  ]);
  const selectedAdditions = useMemo(
    () =>
      pendingDiff.additions.flatMap((name) => judged.addable.get(name) ?? []),
    [judged, pendingDiff.additions]
  );

  const clearPicks = () => {
    setAddedCards(NONE_PICKED);
    setRemovedCards(NONE_PICKED);
  };
  return {
    offeredCount: judged.offered.length,
    /** No suggestion can be added, nor any alternative. */
    fitsNothing: judged.addable.size === 0,
    visible,
    refused,
    addedCards,
    removedCards,
    toggleAdded: (name: string) =>
      setAddedCards((current) => toggleSuggestionSelection(current, name)),
    toggleRemoved: (name: string) =>
      setRemovedCards((current) => toggleSuggestionSelection(current, name)),
    priorityFilter,
    setPriorityFilter,
    showIgnored,
    toggleShowIgnored: () => setShowIgnored((shown) => !shown),
    pendingDiff,
    selectedAdditions,
    clearPicks,
    applyPicks: () => {
      for (const name of pendingDiff.additions) onAddCard(name);
      for (const name of pendingDiff.removals) onRemoveCard(name);
      clearPicks();
    },
  };
}
