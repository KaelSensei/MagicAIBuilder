/**
 * The Turn over button on a double-faced card's row in the editor's list view:
 * where it shows and how large a target it is.
 *
 * Sociable: the row and its controls are the real ones, rendered with the
 * player's messages. Nothing is replaced.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { aDeckCard } from "@/test/builders/card";
import { renderWithIntl } from "@/test/render";
import type { DeckCard } from "@/lib/deck/types";
import { CardListItem } from "./CardListItem";

/** Delver of Secrets, a transforming double-faced card (CR 712.1). */
function delverRow(): DeckCard {
  return aDeckCard({
    id: "row-delver",
    name: "Delver of Secrets // Insectile Aberration",
    manaCost: "{U}",
    cmc: 1,
    typeLine: "Creature — Human Wizard // Creature — Human Insect",
    colorIdentity: ["U"],
    category: "creature",
    cardFaces: [
      {
        name: "Delver of Secrets",
        manaCost: "{U}",
        typeLine: "Creature — Human Wizard",
        oracleText:
          "At the beginning of your upkeep, look at the top card of your library. You may reveal that card. If an instant or sorcery card is revealed this way, transform Delver of Secrets.",
        imageUri: "",
        artCropUri: "",
      },
      {
        name: "Insectile Aberration",
        manaCost: "",
        typeLine: "Creature — Human Insect",
        oracleText: "Flying",
        imageUri: "",
        artCropUri: "",
      },
    ],
  });
}

/** @returns the Turn over button of Delver of Secrets' row */
function turnOverButton(): HTMLElement {
  renderWithIntl(<CardListItem card={delverRow()} />);

  return screen.getByRole("button", { name: "Turn over: Insectile Aberration" });
}

/**
 * I-04 accessibility bundle 5: the row's Turn over button, a text button
 * between the card's badges and its icon buttons.
 */
describe("turn over on a double-faced card's row on touch screens", () => {
  // A touch screen has no hover, so a control revealed on hover alone never
  // shows there (WCAG 2.2 SC 2.4.7).
  it("shows Turn over on screens without hover", () => {
    expect(turnOverButton()).toHaveClass("[@media(hover:none)]:opacity-100");
  });

  // WCAG 2.2 SC 2.5.8: 24 px at least, and the 32 px of the row's icon
  // buttons on a screen without hover. Its label makes it wider than tall, so
  // only its height needs a floor; it was about 14 px tall.
  it("makes Turn over a target 24 px tall, and 32 px on touch screens", () => {
    expect(turnOverButton()).toHaveClass(
      "min-h-6",
      "[@media(hover:none)]:min-h-8"
    );
  });
});
