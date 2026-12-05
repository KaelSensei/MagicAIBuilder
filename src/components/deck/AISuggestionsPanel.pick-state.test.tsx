import { fireEvent, screen } from "@testing-library/react";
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
  ],
  removals: [{ name: "Ornithopter", reason: "Does little here." }],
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
      currentCardNames={["Ornithopter"]}
    />,
    { locale }
  );
}

/**
 * I-04 accessibility: a suggestion's Add button and a removal's Cut button
 * pick the card for the change preview, and a second press puts it back. Once
 * pressed, each button showed a check mark that became its whole name ("✓":
 * its "Deselect <card>" title lost to the text), and nothing said it was
 * pressed or that a second press would undo it. A toggle button keeps its name and
 * says its state through aria-pressed; a name that flips reads as a double
 * negative (WAI-ARIA APG, button pattern,
 * https://www.w3.org/WAI/ARIA/apg/patterns/button/, read 2026-12-05), and
 * #2048 gave the sideboard's selection boxes the same contract.
 */
describe.each([
  ["suggestion's Add button", "Add Sol Ring", "Ajouter Sol Ring"],
  ["removal's Cut button", "Remove Ornithopter", "Retirer Ornithopter"],
] as const)("AISuggestionsPanel %s", (_button, name, frenchName) => {
  it("says it is not pressed before the card is picked", () => {
    renderPanel("fr");

    expect(screen.getByRole("button", { name: frenchName })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("keeps its name once pressed, and says it is pressed", () => {
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name }));

    expect(screen.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("unpicks the card on a second press, and empties the change preview", () => {
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.getByText(/Change preview/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name }));

    expect(screen.queryByText(/Change preview/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });
});
