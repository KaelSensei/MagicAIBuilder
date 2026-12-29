/** What the player picks in the AI's answer, and the change it makes (I-02 slice 4). */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CardSuggestion } from "@/lib/ai/suggestion-types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { useSuggestionPicks } from "./use-suggestion-picks";

const suggest = (name: string): CardSuggestion => ({
  name,
  reason: "",
  category: "draw",
  priority: "high",
});
const namesOf = (cards: readonly { readonly name: string }[]) =>
  cards.map(({ name }) => name);

/** An answer that offers Opt and Ponder, and Brainstorm, which the deck holds. */
function openAnswer(ignored: readonly string[] = [], hasDeck = true) {
  const added: string[] = [];
  const removed: string[] = [];
  const { result } = renderHook(() =>
    useSuggestionPicks({
      result: {
        suggestions: ["Opt", "Ponder", "Brainstorm"].map(suggest),
        removals: [
          { name: "Island", reason: "" },
          { name: "Brainstorm", reason: "" },
        ],
        analysis: "",
        provider: "mock",
      },
      deck: hasDeck ? DECK : null,
      currentCardNames: ["Brainstorm", "Island"],
      ignoredSuggestions: new Set(ignored),
      onAddCard: (name) => added.push(name),
      onRemoveCard: (name) => removed.push(name),
    })
  );
  return { picks: result, added, removed };
}
const DECK = aDeck({
  commander: aDeckCard({ id: "talrand", name: "Talrand" }),
  cards: [aDeckCard({ id: "brainstorm", name: "Brainstorm" })],
});

describe("the picks in an answer", () => {
  it("hide an ignored card, refused or not, until ignored cards are shown", () => {
    const { picks } = openAnswer(["Opt", "Brainstorm"]);
    expect(namesOf(picks.current.visible)).toEqual(["Ponder"]);
    expect(picks.current.refused).toEqual([]);

    act(() => picks.current.toggleShowIgnored());

    expect(namesOf(picks.current.visible)).toEqual(["Opt", "Ponder"]);
    expect(namesOf(picks.current.refused)).toEqual(["Brainstorm"]);
  });

  it("are applied to the deck, cuts included, then cleared", () => {
    const { picks, added, removed } = openAnswer();
    act(() => picks.current.toggleAdded("Ponder"));
    act(() => picks.current.toggleRemoved("Island"));
    expect(namesOf(picks.current.selectedAdditions)).toEqual(["Ponder"]);

    act(() => picks.current.applyPicks());

    expect({ added, removed }).toEqual({
      added: ["Ponder"],
      removed: ["Island"],
    });
    expect(picks.current.pendingDiff).toEqual({ additions: [], removals: [] });
    expect(picks.current.addedCards.size).toBe(0);
    expect(picks.current.removedCards.size).toBe(0);
  });

  it("add nothing the deck holds when only the deck's card names are known", () => {
    const { picks } = openAnswer([], false);
    act(() => picks.current.toggleAdded("Brainstorm"));

    expect(picks.current.pendingDiff.additions).toEqual([]);
  });
});
