/**
 * The marks of a deck card row that say how the card stands: banned, or a Game
 * Changer. Each is an icon with its words, never a colour alone (I-49
 * requirement 2.5).
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CardFace } from "@/lib/scryfall/faces";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { CardListItem } from "./CardListItem";

/** One face, of which the row reads the name alone here. */
const aFace = (name: string): CardFace => ({
  name,
  manaCost: "",
  typeLine: "",
  oracleText: "",
  imageUri: "",
  artCropUri: "",
});

describe("CardListItem marks", () => {
  it("says that a card is banned beside its icon", () => {
    renderWithProviders(<CardListItem card={aDeckCard({ isBanned: true })} />);

    expect(screen.getByText("Banned")).toBeInTheDocument();
  });

  it("says that a card is a Game Changer beside its icon", () => {
    renderWithProviders(
      <CardListItem
        card={aDeckCard({ isGameChanger: true })}
        format="commander"
      />
    );

    expect(screen.getByText("Game Changer")).toBeInTheDocument();
  });

  // I-64 requirement 4.5: the words were in the mark's hover title.
  it.each([
    [false, "Double-faced card"],
    [true, "Flexible land (MDFC)"],
  ])(
    "says what △▽ means to a screen reader (land on the back: %s)",
    (isFlexibleLand, words) => {
      renderWithProviders(
        <CardListItem
          card={aDeckCard({
            name: "Bala Ged Recovery // Bala Ged Sanctuary",
            isFlexibleLand,
            cardFaces: [
              aFace("Bala Ged Recovery"),
              aFace("Bala Ged Sanctuary"),
            ],
          })}
        />
      );

      expect(screen.getByText(words)).toHaveClass("sr-only");
    }
  );

  it("says neither of a legal card that is no Game Changer", () => {
    renderWithProviders(
      <CardListItem card={aDeckCard()} format="commander" />
    );

    expect(screen.queryByText("Banned")).toBeNull();
    expect(screen.queryByText("Game Changer")).toBeNull();
  });
});
