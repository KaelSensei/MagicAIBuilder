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
      name: "Rampant Growth",
      reason: "Finds a land.",
      category: "ramp",
      priority: "low",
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
    />,
    { locale }
  );
}

/**
 * I-04 accessibility: the AI suggestions panel lets the player keep only the
 * suggestions of one priority. The group of priority buttons was named
 * "Suggestion priority" in English on every page, French included, so a
 * French page read an English name aloud, which AC-04-07 forbids.
 */
describe("AISuggestionsPanel priority filter", () => {
  it("is a group named in the player's language", () => {
    renderPanel("fr");

    expect(
      screen.getByRole("group", { name: "Priorité des suggestions" })
    ).toBeInTheDocument();
  });
});
