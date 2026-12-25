/** The alert among the builder's deck problems, on a guest deck: nothing else is there to name a card. */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckProblems } from "./DeckProblems";

const NO_PROBLEMS = {
  bannedCards: [],
  colorIdentityViolations: [],
  commanderRuleIssues: [],
};

const GUEST_DECK = aDeck({ id: GUEST_DECK_ID });

describe("DeckProblems", () => {
  // I-37: a card with a margin around it took 24 px from the deck's cards.
  it("draws the alert from edge to edge, on every screen", () => {
    renderWithProviders(
      <DeckProblems
        deck={GUEST_DECK}
        stats={{ ...NO_PROBLEMS, bannedCards: ["Mana Crypt"] }}
        isSaving={false}
      />
    );

    const alert = screen
      .getByRole("button", { name: "Toggle deck warnings" })
      .closest("[class*='--tone-danger-fill']");

    expect(alert).toHaveClass("rounded-none", "border-0");
    expect(alert?.parentElement).not.toHaveClass("p-3");
  });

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

  it.each<{
    format: DeckFormat;
    locale: TestLocale;
    toggle: string;
    summary: string;
    heading: string;
    explanation: string;
  }>([
    {
      format: "modern",
      locale: "en",
      toggle: "Toggle deck warnings",
      summary: "1 banned",
      heading: "Banned in Modern",
      explanation:
        "These cards appear on the Modern ban list and make the deck illegal.",
    },
    {
      format: "modern",
      locale: "fr",
      toggle: "Afficher/masquer les avertissements",
      summary: "1 bannie",
      heading: "Bannies en Modern",
      explanation:
        "Ces cartes figurent sur la liste des cartes bannies en Modern et rendent le deck illégal.",
    },
    {
      format: "commander",
      locale: "fr",
      toggle: "Afficher/masquer les avertissements",
      summary: "1 bannie",
      heading: "Bannies en Commander",
      explanation:
        "Ces cartes figurent sur la liste des cartes bannies en Commander et rendent le deck illégal.",
    },
  ])(
    "names the deck's own format beside its banned cards: $heading",
    async ({ format, locale, toggle, summary, heading, explanation }) => {
      const user = userEvent.setup();
      renderWithProviders(
        <DeckProblems
          deck={{ ...GUEST_DECK, format }}
          stats={{ ...NO_PROBLEMS, bannedCards: ["Mental Misstep"] }}
          isSaving={false}
        />,
        { locale }
      );
      expect(screen.getByText(summary)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: toggle }));

      expect(screen.getByText(heading)).toBeInTheDocument();
      expect(screen.getByText(explanation)).toBeInTheDocument();
    }
  );
});
