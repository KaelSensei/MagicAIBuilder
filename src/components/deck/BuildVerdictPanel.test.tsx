/**
 * The verdict panel (I-02 slice 3): passed, corrected and rejected are words,
 * the count or the rules sit at the top, and a rejection offers no deck.
 */
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckCorrection } from "@/app/api/ai/build/types";
import { renderWithIntl } from "@/test/render-with-intl";
import { BuildVerdictPanel } from "./BuildVerdictPanel";

const REMOVED: DeckCorrection = {
  action: "removed",
  name: "Mana Crypt",
  quantity: 1,
  reason: "banned",
};

describe("BuildVerdictPanel", () => {
  it("shows a passed deck as passed, with no corrections, in English and French", () => {
    const onOpenDeck = vi.fn();
    const { unmount } = renderWithIntl(
      <BuildVerdictPanel
        verdict={{ status: "passed", correctionCount: 0 }}
        onOpenDeck={onOpenDeck}
      />
    );
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: passed",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("No corrections. The list was legal as generated.")
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open the deck" }));
    expect(onOpenDeck).toHaveBeenCalledOnce();
    unmount();

    renderWithIntl(
      <BuildVerdictPanel
        verdict={{ status: "passed", correctionCount: 0 }}
        onOpenDeck={vi.fn()}
      />,
      { locale: "fr" }
    );
    expect(
      screen.getByRole("heading", {
        name: "Vérifié avec les données des cartes : accepté",
      })
    ).toBeInTheDocument();
  });

  it("shows a corrected deck as corrected and counts the changes at the top", () => {
    renderWithIntl(
      <BuildVerdictPanel
        verdict={{
          status: "corrected",
          correctionCount: 1,
          corrections: [REMOVED],
        }}
        onOpenDeck={vi.fn()}
      />
    );
    expect(screen.getByText("Corrected")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: 1 correction",
      })
    ).toBeInTheDocument();
    expect(screen.queryByText("passed")).not.toBeInTheDocument();
  });

  it("shows a rejected deck's rules in the player's language and offers no deck to open", () => {
    const rejected = {
      status: "rejected",
      rules: [{ code: "invalid_quantity", params: { card: "Island" } }],
    } as const;
    const { unmount } = renderWithIntl(
      <BuildVerdictPanel verdict={rejected} />
    );
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: rejected",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Island has an invalid quantity.")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open the deck" })
    ).not.toBeInTheDocument();
    unmount();

    renderWithIntl(<BuildVerdictPanel verdict={rejected} />, { locale: "fr" });
    expect(
      screen.getByText("Island a un nombre d’exemplaires invalide.")
    ).toBeInTheDocument();
  });

  it("words the release day of a preview card and the count of cards too many", () => {
    renderWithIntl(
      <BuildVerdictPanel
        verdict={{
          status: "rejected",
          rules: [
            {
              code: "preview",
              params: { card: "Tidewater Admiral", releasesOn: "2027-02-05" },
            },
            { code: "too_many_cards", params: { count: 1 } },
          ],
        }}
      />,
      { locale: "fr" }
    );
    expect(
      screen.getByText(
        "Tidewater Admiral est une carte en avant-première, légale en Commander à partir du 5 février 2027."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Le deck généré a 1 carte de trop et pas assez de terrains de base à retirer."
      )
    ).toBeInTheDocument();
  });

  it("lists a rule once per time the check named it, each with its own key", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const nameless = { code: "card_without_name", params: {} } as const;

    try {
      renderWithIntl(
        <BuildVerdictPanel
          verdict={{ status: "rejected", rules: [nameless, nameless] }}
        />
      );

      expect(
        screen.getAllByText(
          "The generated deck contains a card without a name."
        )
      ).toHaveLength(2);
      const duplicateKeyWarnings = consoleError.mock.calls.filter((call) =>
        call.some((arg) => typeof arg === "string" && arg.includes("same key"))
      );
      expect(duplicateKeyWarnings).toEqual([]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("shows a card name from the model as text, never as markup", () => {
    renderWithIntl(
      <BuildVerdictPanel
        verdict={{
          status: "rejected",
          rules: [
            {
              code: "unknown_commander",
              params: { card: "<b>Bold</b> {name}" },
            },
          ],
        }}
      />
    );
    expect(
      screen.getByText("The commander <b>Bold</b> {name} is not a known card.")
    ).toBeInTheDocument();
    expect(document.querySelector("b")).toBeNull();
  });

  it("stays rejected when the check named no rule, and does not say the deck passed", () => {
    renderWithIntl(
      <BuildVerdictPanel verdict={{ status: "rejected", rules: [] }} />
    );
    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: rejected",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("The check rejected the deck and named no rule.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/passed/i)).not.toBeInTheDocument();
  });
});
