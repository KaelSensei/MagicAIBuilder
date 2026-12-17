import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckCorrection } from "@/app/api/ai/build/types";
import { renderWithIntl } from "@/test/render-with-intl";
import { GeneratedDeckCorrections } from "./GeneratedDeckCorrections";

const CORRECTIONS: readonly DeckCorrection[] = [
  {
    action: "removed",
    name: "Lightning Bolt",
    quantity: 1,
    reason: "outside_color_identity",
  },
  {
    action: "removed",
    name: "Totally Real Card",
    quantity: 1,
    reason: "unknown_card",
  },
  { action: "added", name: "Island", quantity: 2, reason: "fill_to_size" },
];

describe("GeneratedDeckCorrections", () => {
  it("shows the number of corrections and each change with the rule behind it", () => {
    renderWithIntl(
      <GeneratedDeckCorrections
        corrections={CORRECTIONS}
        onOpenDeck={vi.fn()}
      />
    );

    expect(
      screen.getByRole("heading", {
        name: "Checked against card data: 3 corrections",
      })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent)
    ).toEqual([
      "Removed Lightning Bolt: outside your commander's color identity",
      "Removed Totally Real Card: no card has this name",
      "Added Island ×2: to bring the deck to 100 cards",
    ]);
  });

  it("speaks French when the player does", () => {
    renderWithIntl(
      <GeneratedDeckCorrections
        corrections={CORRECTIONS.slice(0, 1)}
        onOpenDeck={vi.fn()}
      />,
      {
        locale: "fr",
      }
    );

    expect(
      screen.getByRole("heading", {
        name: "Vérifié avec les données des cartes : 1 correction",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent(
      "Retrait de Lightning Bolt : hors de l’identité de couleur de votre commandant"
    );
  });

  describe("a preview card removed from the list (I-73 3.5)", () => {
    const PREVIEW: readonly DeckCorrection[] = [
      {
        action: "removed",
        name: "Tidewater Oracle",
        quantity: 1,
        reason: "preview",
        releasesOn: "2027-02-05",
      },
    ];

    it.each([
      {
        locale: "en",
        text: "Removed Tidewater Oracle: a preview card, legal in Commander from February 5, 2027",
      },
      {
        locale: "fr",
        text: "Retrait de Tidewater Oracle : une carte en avant-première, légale en Commander à partir du 5 février 2027",
      },
    ] as const)(
      "names it a preview with its release day, never 'not legal' ($locale)",
      ({ locale, text }) => {
        renderWithIntl(
          <GeneratedDeckCorrections
            corrections={PREVIEW}
            onOpenDeck={vi.fn()}
          />,
          { locale }
        );

        expect(screen.getByRole("listitem")).toHaveTextContent(text);
      }
    );
  });

  describe("a Game Changer beyond the bracket's limit (I-02 5.1)", () => {
    it.each([
      {
        locale: "en",
        bracket: 2,
        limit: 0,
        text: "Removed Rhystic Study: a Game Changer, and Bracket 2 (Battlecruiser) allows none",
      },
      {
        locale: "en",
        bracket: 3,
        limit: 3,
        text: "Removed Rhystic Study: a Game Changer, and Bracket 3 (Clash) allows at most 3",
      },
      {
        locale: "fr",
        bracket: 2,
        limit: 0,
        text: "Retrait de Rhystic Study : un Game Changer, et le Bracket 2 (Croiseur de bataille) n’en autorise aucun",
      },
      {
        locale: "fr",
        bracket: 3,
        limit: 3,
        text: "Retrait de Rhystic Study : un Game Changer, et le Bracket 3 (Affrontement) n’en autorise pas plus de 3",
      },
    ] as const)(
      "names Bracket $bracket and its limit ($locale)",
      ({ locale, bracket, limit, text }) => {
        renderWithIntl(
          <GeneratedDeckCorrections
            corrections={[
              {
                action: "removed",
                name: "Rhystic Study",
                quantity: 1,
                reason: "game_changer",
                bracket,
                limit,
              },
            ]}
            onOpenDeck={vi.fn()}
          />,
          { locale }
        );

        expect(screen.getByRole("listitem")).toHaveTextContent(text);
      }
    );
  });

  it("opens the deck only when the player asks", () => {
    const onOpenDeck = vi.fn();
    renderWithIntl(
      <GeneratedDeckCorrections
        corrections={CORRECTIONS}
        onOpenDeck={onOpenDeck}
      />
    );

    expect(onOpenDeck).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open the deck" }));
    expect(onOpenDeck).toHaveBeenCalledTimes(1);
  });
});
