import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DeckImage } from "@/lib/deck/social-image";
import { DeckSocialImage } from "./DeckSocialImage";
import type { DeckSocialImageLabels } from "./deck-social-image-labels";

const DECK: DeckImage = {
  name: "Turbo Naus, faster",
  commanders: ["Tymna the Weaver", "Kraum, Ludevic's Opus"],
  colorIdentity: ["W", "B"],
  cardCount: 100,
  author: "Kael",
  targetBracket: 4,
  forkedFrom: { name: "Turbo Naus", author: "Alex" },
};

const LABELS: DeckSocialImageLabels = {
  byAuthor: "by Kael",
  facts: ["100 cards", "Target bracket 4"],
  forkedFrom: "Forked from Turbo Naus by Alex",
};

describe("DeckSocialImage", () => {
  it("prints the deck's name, commanders, author, facts and fork credit", () => {
    render(<DeckSocialImage deck={DECK} labels={LABELS} />);

    expect(screen.getByText("Turbo Naus, faster")).toBeInTheDocument();
    expect(
      screen.getByText("Tymna the Weaver + Kraum, Ludevic's Opus")
    ).toBeInTheDocument();
    expect(screen.getByText("by Kael")).toBeInTheDocument();
    expect(
      screen.getByText("100 cards · Target bracket 4")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Forked from Turbo Naus by Alex")
    ).toBeInTheDocument();
  });

  it("leaves no empty line for an author or an original the deck does not have", () => {
    const { container } = render(
      <DeckSocialImage
        deck={{ ...DECK, commanders: [] }}
        labels={{ byAuthor: null, facts: ["100 cards"], forkedFrom: null }}
      />
    );

    const lines = [...container.querySelectorAll("div")].filter(
      (element) => element.childElementCount === 0
    );
    expect(lines.map((line) => line.textContent)).toEqual([
      "MagicAIBuilder",
      "W",
      "B",
      "Turbo Naus, faster",
      "100 cards",
    ]);
  });
});
