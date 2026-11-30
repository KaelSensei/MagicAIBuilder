/**
 * The turn-over button of a double-faced card (I-04 accessibility bundle 5).
 *
 * `CardFlip` draws every two-faced card the player sees as an image: the
 * search grid, the deck's grid tiles, the command zone and the side zones.
 * Its turn-over button sat at opacity 0 until a pointer hovered the card, so a
 * keyboard user tabbed onto an invisible control (WCAG 2.2 SC 2.4.7) and a
 * touch screen, which has no hover, never showed it.
 *
 * jsdom computes no stylesheet, so these tests read the reveal classes;
 * `e2e/search.spec.ts` measures the opacity Chromium draws.
 *
 * @module components/card/CardFlip.test
 */
import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type { CardFace } from "@/lib/deck/types";
import { renderWithIntl } from "@/test/render-with-intl";
import { CardFlip } from "./CardFlip";

/** Delver of Secrets // Insectile Aberration, a transform card (CR 712.1). */
const DELVER_FRONT: CardFace = {
  name: "Delver of Secrets",
  manaCost: "{U}",
  typeLine: "Creature — Human Wizard",
  oracleText: "",
  imageUri: "https://cards.scryfall.io/grid/front/6/9/delver.webp",
  artCropUri: "",
};
const DELVER_BACK: CardFace = {
  name: "Insectile Aberration",
  manaCost: "",
  typeLine: "Creature — Human Insect",
  oracleText: "Flying",
  imageUri: "https://cards.scryfall.io/grid/back/6/9/delver.webp",
  artCropUri: "",
};

describe("CardFlip — the turn-over button", () => {
  it("shows itself to a keyboard user who focuses it", () => {
    renderWithIntl(<CardFlip frontFace={DELVER_FRONT} backFace={DELVER_BACK} />);

    expect(
      screen.getByRole("button", { name: "Turn over: Insectile Aberration" })
    ).toHaveClass("focus-visible:opacity-100");
  });

  it("stays visible on a touch screen, which has no hover", () => {
    renderWithIntl(<CardFlip frontFace={DELVER_FRONT} backFace={DELVER_BACK} />);

    expect(
      screen.getByRole("button", { name: "Turn over: Insectile Aberration" })
    ).toHaveClass("[@media(hover:none)]:opacity-100");
  });

  it("is named in the player's language after the face it turns to", () => {
    renderWithIntl(<CardFlip frontFace={DELVER_FRONT} backFace={DELVER_BACK} />, {
      locale: "fr",
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Retourner : Insectile Aberration" })
    );

    expect(
      screen.getByRole("button", { name: "Voir le recto : Delver of Secrets" })
    ).toBeInTheDocument();
  });
});
