/**
 * The hero's opening hand: served with the page, counted under the cards, and
 * dealt again on demand.
 *
 * Sociable: the real deal and the real catalogs. Only the shuffle is decided
 * here, through `Math.random`.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStringWithIntl } from "@/test/hydrate-with-intl";
import { renderWithIntl } from "@/test/render-with-intl";
import { OpeningHand } from "./OpeningHand";

/** The names of the cards on screen, left to right. */
function handOnScreen(): readonly (string | null)[] {
  return within(screen.getByRole("list", { name: "An opening hand" }))
    .getAllByRole("img")
    .map((card) => card.getAttribute("alt"));
}

describe("OpeningHand", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens on seven cards, lands first, then the spells by mana value", () => {
    renderWithIntl(<OpeningHand />);

    expect(handOnScreen()).toEqual([
      "Flooded Strand",
      "Misty Rainforest",
      "Command Tower",
      "Sol Ring",
      "Cyclonic Rift",
      "Eternal Witness",
      "Elspeth, Storm Slayer",
    ]);
  });

  it("puts the hand in the server's HTML, so it shows without JavaScript", () => {
    const html = renderToStringWithIntl(<OpeningHand />);

    expect(html).toContain("Flooded Strand");
    expect(html).toContain("Elspeth, Storm Slayer");
  });

  it("asks first for the three cards a phone shows as the page opens, then for the others", () => {
    renderWithIntl(<OpeningHand />);

    const cards = screen.getAllByRole("img");
    expect(cards.map((card) => card.getAttribute("fetchpriority"))).toEqual([
      "high",
      "high",
      "high",
      "low",
      "low",
      "low",
      "low",
    ]);
    // A wide screen shows all seven: none may wait for the layout.
    for (const card of cards) {
      expect(card).not.toHaveAttribute("loading", "lazy");
    }
  });

  it("counts the lands, the spells and their average under the hand", () => {
    renderWithIntl(<OpeningHand />);

    expect(
      screen.getByText(
        "Opening hand: 3 lands, 4 spells, average mana value 2.8"
      )
    ).toBeInTheDocument();
  });

  it("counts the hand in French", () => {
    renderWithIntl(<OpeningHand />, { locale: "fr" });

    expect(screen.getByText(/3 terrains, 4 sorts.*2,8/)).toBeInTheDocument();
  });

  it("deals another hand on demand, with its own count, read out when it changes", async () => {
    // The shuffle takes the first card left each time: the pool's first seven, all lands.
    vi.spyOn(Math, "random").mockReturnValue(0);
    renderWithIntl(<OpeningHand />);

    await userEvent.click(
      screen.getByRole("button", { name: "Draw another hand" })
    );

    expect(handOnScreen()).toEqual([
      "Flooded Strand",
      "Misty Rainforest",
      "Command Tower",
      "Verdant Catacombs",
      "Path of Ancestry",
      "Exotic Orchard",
      "Bojuka Bog",
    ]);
    const summary = screen.getByText(
      "Opening hand: 7 lands, 0 spells, average mana value 0.0"
    );
    expect(summary).toHaveAttribute("aria-live", "polite");
  });

  it("plays the deal only on a new hand, and only for a player who accepts motion", async () => {
    renderWithIntl(<OpeningHand />);
    const cards = () => screen.getAllByRole("listitem");

    for (const card of cards()) {
      expect(card.className).not.toContain("animate-deal");
    }

    await userEvent.click(
      screen.getByRole("button", { name: "Draw another hand" })
    );

    for (const card of cards()) {
      expect(card).toHaveClass("motion-safe:animate-deal");
    }
  });
});
