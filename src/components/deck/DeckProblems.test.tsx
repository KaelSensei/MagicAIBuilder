/** The alert among the builder's deck problems, on a guest deck: nothing else is there to name a card. */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { DeckProblems } from "./DeckProblems";

const NO_PROBLEMS = {
  bannedCards: [],
  colorIdentityViolations: [],
  commanderRuleIssues: [],
};

const GUEST_DECK = aDeck({ id: GUEST_DECK_ID });

describe("DeckProblems", () => {
  it("brings a dismissed alert back when the deck's problems change", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <DeckProblems
        deck={GUEST_DECK}
        stats={{ ...NO_PROBLEMS, bannedCards: ["Mana Crypt"] }}
        isSaving={false}
      />
    );
    expect(screen.getByText("1 banned")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Dismiss deck warnings" })
    );
    expect(screen.queryByText("1 banned")).not.toBeInTheDocument();

    rerender(
      <DeckProblems
        deck={GUEST_DECK}
        stats={{ ...NO_PROBLEMS, bannedCards: ["Mana Crypt", "Time Vault"] }}
        isSaving={false}
      />
    );
    expect(screen.getByText("2 banned")).toBeInTheDocument();
  });
});
