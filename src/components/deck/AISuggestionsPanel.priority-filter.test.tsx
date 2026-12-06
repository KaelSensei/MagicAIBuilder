import { fireEvent, screen, within } from "@testing-library/react";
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
 * French page read an English name aloud, which AC-04-07 forbids. The chosen
 * button differed from the others by its colour alone and exposed no state,
 * so a screen reader could not tell which priority was kept (AC-04-08).
 */
describe("AISuggestionsPanel priority filter", () => {
  it("is a group named in the player's language", () => {
    renderPanel("fr");

    expect(
      screen.getByRole("group", { name: "Priorité des suggestions" })
    ).toBeInTheDocument();
  });

  it("keeps only the suggestions of the priority the player picks", () => {
    renderPanel();
    expect(screen.getByText("Rampant Growth")).toBeInTheDocument();

    fireEvent.click(priorityButton("High"));

    expect(screen.getByText("Sol Ring")).toBeInTheDocument();
    expect(screen.queryByText("Rampant Growth")).not.toBeInTheDocument();
  });

  it("says which priority is chosen: All at first, then the one the player picks", () => {
    renderPanel();
    expect(priorityButton("All")).toHaveAttribute("aria-pressed", "true");
    expect(priorityButton("High")).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(priorityButton("High"));

    expect(priorityButton("High")).toHaveAttribute("aria-pressed", "true");
    expect(priorityButton("All")).toHaveAttribute("aria-pressed", "false");
  });
});

function priorityButton(name: string): HTMLElement {
  return within(
    screen.getByRole("group", { name: "Suggestion priority" })
  ).getByRole("button", { name });
}
