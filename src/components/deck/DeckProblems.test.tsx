/** The builder's deck problems, above the card list. */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { DeckProblems } from "./DeckProblems";

const NO_PROBLEMS = {
  bannedCards: [],
  colorIdentityViolations: [],
  commanderRuleIssues: [],
};

describe("DeckProblems", () => {
  it("brings a dismissed alert back when the deck's problems change", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithProviders(
      <DeckProblems stats={{ ...NO_PROBLEMS, bannedCards: ["Mana Crypt"] }} />
    );
    expect(screen.getByText("1 banned")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Dismiss deck warnings" })
    );
    expect(screen.queryByText("1 banned")).not.toBeInTheDocument();

    rerender(
      <DeckProblems
        stats={{ ...NO_PROBLEMS, bannedCards: ["Mana Crypt", "Time Vault"] }}
      />
    );
    expect(screen.getByText("2 banned")).toBeInTheDocument();
  });
});
