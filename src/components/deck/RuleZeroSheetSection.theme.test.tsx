/**
 * I-102 slice 5: the Rule 0 sheet shows the theme its owner saved with the
 * deck, beside the declared fields, with the product's count of the cards on
 * it (requirement 5.1).
 *
 * Sociable: the section, its form, the theme's reader and its count run for
 * real. MSW answers the deck's Rule 0 route with no sheet yet.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { RuleZeroSheetSection } from "@/components/deck/RuleZeroSheetSection";
import type { DeckTheme } from "@/lib/deck/theme-match";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

setupMsw(
  http.get("/api/decks/:deckId/rule-zero", () =>
    HttpResponse.json({ sheet: null })
  )
);

/** One Dragon and one artifact. */
const CARDS = [
  aDeckCard({
    id: "shivan-dragon",
    name: "Shivan Dragon",
    typeLine: "Creature — Dragon",
  }),
  aDeckCard({ id: "sol-ring", name: "Sol Ring", typeLine: "Artifact" }),
];

const DRAGONS: DeckTheme = {
  handles: [{ kind: "creatureType", value: "Dragon" }],
  match: "any",
};

/** Opens the Rule 0 sheet of a deck of `CARDS` that stores `theme`. */
async function openSheet(
  theme: unknown,
  locale: "en" | "fr" = "en"
): Promise<void> {
  renderWithProviders(
    <RuleZeroSheetSection deck={aDeck({ cards: CARDS, theme })} />,
    { locale }
  );
  await userEvent.setup().click(screen.getByRole("button"));
  await screen.findByRole("form");
}

describe("the theme on the Rule 0 sheet", () => {
  it("shows the owner's handle and how many cards are on it", async () => {
    await openSheet(DRAGONS);

    const theme = screen.getByRole("complementary", { name: "Your theme" });
    expect(theme).toHaveTextContent(
      "Creature type: Dragon; 1 of 2 cards on theme"
    );
    expect(theme).toHaveTextContent(
      "You named this theme. The site counts the cards."
    );
  });

  it("joins two handles with “or” when a card needs only one of them", async () => {
    await openSheet({
      handles: [
        { kind: "creatureType", value: "Dragon" },
        { kind: "nameWord", value: "Ring" },
      ],
      match: "any",
    });

    expect(
      screen.getByRole("complementary", { name: "Your theme" })
    ).toHaveTextContent(
      "Creature type: Dragon or Word in name: Ring; 2 of 2 cards on theme"
    );
  });

  it("joins two handles with “and” when a card needs both", async () => {
    await openSheet({
      handles: [
        { kind: "creatureType", value: "Dragon" },
        { kind: "nameWord", value: "Shivan" },
      ],
      match: "all",
    });

    expect(
      screen.getByRole("complementary", { name: "Your theme" })
    ).toHaveTextContent(
      "Creature type: Dragon and Word in name: Shivan; 1 of 2 cards on theme"
    );
  });

  it("reads in French", async () => {
    await openSheet(
      {
        handles: [
          { kind: "creatureType", value: "Dragon" },
          { kind: "nameWord", value: "Ring" },
        ],
        match: "any",
      },
      "fr"
    );

    const theme = screen.getByRole("complementary", { name: "Votre thème" });
    expect(theme).toHaveTextContent(
      "Type de créature : Dragon ou Mot du nom : Ring ; 2 sur 2 cartes dans le thème"
    );
    expect(theme).toHaveTextContent(
      "Vous avez choisi ce thème. Le site compte les cartes."
    );
  });

  it.each([
    ["stores no theme", null],
    [
      "stores a theme this version cannot read",
      { handles: [{ kind: "artist", value: "Rebecca Guay" }], match: "any" },
    ],
  ])("says nothing of a theme when the deck %s", async (_deck, theme) => {
    await openSheet(theme);

    expect(
      screen.queryByRole("complementary", { name: "Your theme" })
    ).toBeNull();
    expect(screen.queryByText(/on theme/)).toBeNull();
  });
});
