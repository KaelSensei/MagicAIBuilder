/**
 * The marks of a deck card row that say how the card stands: banned, or a Game
 * Changer. Each is an icon with its words, never a colour alone (I-49
 * requirement 2.5).
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { CardListItem } from "./CardListItem";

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

  it("says neither of a legal card that is no Game Changer", () => {
    renderWithProviders(
      <CardListItem card={aDeckCard()} format="commander" />
    );

    expect(screen.queryByText("Banned")).toBeNull();
    expect(screen.queryByText("Game Changer")).toBeNull();
  });
});
