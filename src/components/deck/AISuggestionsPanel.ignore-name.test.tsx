import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AISuggestionResult } from "@/hooks/useAISuggestions";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { AISuggestionsPanel } from "./AISuggestionsPanel";

const result: AISuggestionResult = {
  suggestions: [
    {
      name: "Sol Ring",
      reason: "Helps ramp.",
      category: "ramp",
      priority: "high",
    },
    {
      name: "Arcane Signet",
      reason: "Fixes mana.",
      category: "ramp",
      priority: "medium",
    },
  ],
  removals: [],
  analysis: "",
  provider: "mock",
};

function renderPanel(locale: TestLocale = "en") {
  renderWithIntl(
    <AISuggestionsPanel
      result={result}
      isLoading={false}
      error={null}
      onAnalyze={vi.fn()}
      onAddCard={vi.fn()}
      onRemoveCard={vi.fn()}
      onIgnoreSuggestion={vi.fn()}
    />,
    { locale }
  );
}

/**
 * I-04 accessibility (AC-04-07, AC-04-08): a suggestion's Ignore button shows
 * only a cross, and its one name was the title "Ignore suggestion", the same
 * on every row, so a screen reader listing the panel's buttons read the same
 * name once per suggestion with no way to tell which card each one ignores
 * (WCAG 2.2 SC 2.4.6, 4.1.2). Like the Add button beside it ("Add <card>",
 * `SuggestionPickButton`), it names its card, in the player's language.
 */
describe("AISuggestionsPanel Ignore button name", () => {
  it("names each suggestion's Ignore button after its card", () => {
    renderPanel();

    expect(
      screen.getByRole("button", { name: "Ignore Sol Ring" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ignore Arcane Signet" })
    ).toBeInTheDocument();
  });

  it("names the Ignore button in the player's language", () => {
    renderPanel("fr");

    expect(
      screen.getByRole("button", { name: "Ignorer Sol Ring" })
    ).toBeInTheDocument();
  });

  // I-64 requirement 4.5: a hover title repeated it for the mouse alone.
  it("says its name once, to a screen reader", () => {
    renderPanel();

    expect(
      screen.getByRole("button", { name: "Ignore Sol Ring" })
    ).not.toHaveAttribute("title");
  });
});
