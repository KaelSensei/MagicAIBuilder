import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/test/render-with-intl";
import { SuggestionAlternatives } from "./SuggestionAlternatives";

describe("SuggestionAlternatives", () => {
  it("labels the tradeoff and lets the player choose an alternative", () => {
    const onAdd = vi.fn();
    renderWithIntl(
      <SuggestionAlternatives
        alternatives={[
          {
            name: "Fellwar Stone",
            reason: "A cheaper mana rock.",
            dimension: "budget",
          },
        ]}
        addedCards={new Set()}
        onAdd={onAdd}
      />
    );

    expect(screen.getByText("1 alternative")).toBeInTheDocument();
    expect(screen.getByText("Budget")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Fellwar Stone" }));
    expect(onAdd).toHaveBeenCalledWith("Fellwar Stone");
  });

  // I-04 accessibility: once picked, the button renamed itself "Deselect
  // <card>". A toggle button keeps its name and says its state through
  // aria-pressed (WAI-ARIA APG, button pattern,
  // https://www.w3.org/WAI/ARIA/apg/patterns/button/, read 2026-12-05).
  it.each([
    ["not picked", new Set<string>(), "false"],
    ["picked", new Set(["Fellwar Stone"]), "true"],
  ])(
    "keeps the Add name of an alternative that is %s, and says its state",
    (_state, addedCards, pressed) => {
      renderWithIntl(
        <SuggestionAlternatives
          alternatives={[
            {
              name: "Fellwar Stone",
              reason: "A cheaper mana rock.",
              dimension: "budget",
            },
          ]}
          addedCards={addedCards}
          onAdd={vi.fn()}
        />
      );

      expect(
        screen.getByRole("button", { name: "Add Fellwar Stone" })
      ).toHaveAttribute("aria-pressed", pressed);
    }
  );

  it("disables alternatives with a verified legality failure", () => {
    const onAdd = vi.fn();
    renderWithIntl(
      <SuggestionAlternatives
        alternatives={[
          {
            name: "Off-color Stone",
            reason: "Wrong color.",
            dimension: "power",
            evidence: {
              role: "ramp",
              synergy: "Wrong color",
              manaValue: 2,
              curve: { position: "below", deckAverage: 3 },
              colorIdentity: ["R"],
              colorCompatible: false,
              formatLegality: { format: "commander", legal: true },
              priceUsd: 1,
              verified: true,
            },
          },
        ]}
        addedCards={new Set()}
        onAdd={onAdd}
      />
    );

    const button = screen.getByRole("button", {
      name: /cannot add off-color stone/i,
    });
    expect(button).toBeDisabled();
    // I-49 requirement 2.5: it showed the "+" of a card that can be added, on red.
    expect(button.querySelector("[data-status='error']")).toBeInTheDocument();
    fireEvent.click(button);
    expect(onAdd).not.toHaveBeenCalled();
  });
});
