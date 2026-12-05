import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AISuggestionResult } from "@/hooks/useAISuggestions";
import { renderWithIntl } from "@/test/render-with-intl";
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

/** The box of the deck editor's row icon buttons: 24 px, and 32 px on a touch screen. */
const ROW_BUTTON_SIZE = [
  "h-6",
  "w-6",
  "[@media(hover:none)]:h-8",
  "[@media(hover:none)]:w-8",
] as const;

function renderPanel(onIgnoreSuggestion = vi.fn()) {
  renderWithIntl(
    <AISuggestionsPanel
      result={result}
      isLoading={false}
      error={null}
      onAnalyze={vi.fn()}
      onAddCard={vi.fn()}
      onRemoveCard={vi.fn()}
      onIgnoreSuggestion={onIgnoreSuggestion}
    />
  );
}

// I-04 accessibility bundle 5 (WCAG 2.2 SC 2.5.8): a suggestion's Ignore
// button was 20 px on every screen, beside an Add button of 24 px.
describe("AISuggestionsPanel row buttons", () => {
  it("sizes a suggestion's Ignore button at 24 px, and 32 px on a touch screen", () => {
    renderPanel();

    expect(
      screen.getByRole("button", { name: "Ignore suggestion" })
    ).toHaveClass(...ROW_BUTTON_SIZE);
  });

  it("sizes a suggestion's Add button as the Ignore button beside it", () => {
    renderPanel();

    expect(screen.getByRole("button", { name: "Add Sol Ring" })).toHaveClass(
      ...ROW_BUTTON_SIZE
    );
  });

  it("sizes a removal's Cut button as a suggestion's buttons", () => {
    renderPanel();

    expect(
      screen.getByRole("button", { name: "Remove Ornithopter" })
    ).toHaveClass(...ROW_BUTTON_SIZE);
  });

  it("characterization: ignoring a suggestion hands its card name to the deck page", () => {
    const onIgnoreSuggestion = vi.fn();
    renderPanel(onIgnoreSuggestion);

    fireEvent.click(screen.getByRole("button", { name: "Ignore suggestion" }));

    expect(onIgnoreSuggestion).toHaveBeenCalledWith("Sol Ring");
  });
});
