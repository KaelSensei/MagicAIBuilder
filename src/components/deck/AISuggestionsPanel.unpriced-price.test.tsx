/**
 * I-02, AC-02-05: the AI suggestions' change preview never shows a zero in
 * place of an unknown price.
 *
 * Scryfall has no US dollar price for some printings, so a deck row or a
 * suggested card may hold none. Its copies used to add $0.00 to "Known card
 * value" without a word, so adding such a card looked free.
 *
 * Sociable: the real panel, preview, projection and catalogs. The player picks
 * suggestions and cuts with the panel's own buttons.
 */
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type {
  AISuggestionResult,
  CardSuggestion,
} from "@/hooks/useAISuggestions";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { AISuggestionsPanel } from "./AISuggestionsPanel";

const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring", price: 2 });
const TEN_UNPRICED_ISLANDS = aDeckCard({
  id: "island",
  name: "Island",
  quantity: 10,
  price: null,
});
const UNPRICED_ORNITHOPTER = aDeckCard({
  id: "ornithopter",
  name: "Ornithopter",
  price: null,
});
const CUT_ORNITHOPTER = { name: "Ornithopter", reason: "Does little here." };

/** A suggested Arcane Signet whose evidence holds this price, or none. */
function suggestedSignet(priceUsd: number | null): CardSuggestion {
  return {
    name: "Arcane Signet",
    reason: "Helps ramp.",
    category: "ramp",
    priority: "high",
    evidence: {
      role: "ramp",
      synergy: "",
      manaValue: 2,
      curve: null,
      colorIdentity: [],
      colorCompatible: true,
      formatLegality: { format: "commander", legal: true },
      priceUsd,
      verified: true,
    },
  };
}

/** Opens the panel on a deck holding these rows, with this reply from the copilot. */
function openPanel(
  currentCards: readonly DeckCard[],
  reply: Partial<Pick<AISuggestionResult, "suggestions" | "removals">>,
  locale: TestLocale = "en"
): void {
  renderWithIntl(
    <AISuggestionsPanel
      result={{
        suggestions: [],
        removals: [],
        analysis: "",
        provider: "mock",
        ...reply,
      }}
      isLoading={false}
      error={null}
      onAnalyze={vi.fn()}
      onAddCard={vi.fn()}
      onRemoveCard={vi.fn()}
      currentCardNames={currentCards.map((card) => card.name)}
      currentCards={currentCards}
    />,
    { locale }
  );
}

/** Picks a suggestion or a cut, as a player does before applying the change. */
function pick(buttonName: string): void {
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
}

/**
 * @returns what the preview's price row reads before and after the change,
 *   with French's no-break spaces written as plain ones
 */
function knownCardValue(label = "Known card value"): readonly string[] {
  const row = screen.getByText(label).parentElement;
  const texts = [...(row?.querySelectorAll("span") ?? [])].map((cell) =>
    (cell.textContent ?? "").replaceAll(/\s/g, " ")
  );
  return texts.filter((text) => text !== label);
}

describe("AISuggestionsPanel change preview, when a card has no price", () => {
  it("says an added card has no price, so it does not look free", () => {
    openPanel([SOL_RING], { suggestions: [suggestedSignet(null)] });

    pick("Add Arcane Signet");

    expect(knownCardValue()).toEqual(["$2.00", "$2.00 · 1 without price"]);
  });

  it("counts every copy the deck holds without a price, on both sides", () => {
    openPanel([SOL_RING, TEN_UNPRICED_ISLANDS], {
      suggestions: [suggestedSignet(1)],
    });

    pick("Add Arcane Signet");

    expect(knownCardValue()).toEqual([
      "$2.00 · 10 without price",
      "$3.00 · 10 without price",
    ]);
  });

  it("says no price, never $0.00, while no card has one", () => {
    openPanel([TEN_UNPRICED_ISLANDS], { suggestions: [suggestedSignet(null)] });

    pick("Add Arcane Signet");

    expect(knownCardValue()).toEqual(["no price", "no price"]);
  });

  it("drops the note once the only card without a price is cut", () => {
    openPanel([SOL_RING, UNPRICED_ORNITHOPTER], {
      removals: [CUT_ORNITHOPTER],
    });

    pick("Remove Ornithopter");

    expect(knownCardValue()).toEqual(["$2.00 · 1 without price", "$2.00"]);
  });

  it("says it in the player's language", () => {
    openPanel(
      [UNPRICED_ORNITHOPTER],
      { suggestions: [suggestedSignet(1)] },
      "fr"
    );

    pick("Ajouter Arcane Signet");

    expect(knownCardValue("Valeur connue des cartes")).toEqual([
      "sans prix",
      "1,00 $US · 1 sans prix",
    ]);
  });
});

describe("AISuggestionsPanel change preview, when every price is known", () => {
  it("shows the two amounts alone", () => {
    openPanel([SOL_RING], { suggestions: [suggestedSignet(1)] });

    pick("Add Arcane Signet");

    expect(knownCardValue()).toEqual(["$2.00", "$3.00"]);
  });
});
