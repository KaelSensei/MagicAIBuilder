import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { aManaBaseDeck } from "@/lib/deck/fixtures/mana-base-deck";
import { buildManaBaseCheck } from "@/lib/deck/mana-base-check";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck } from "@/lib/deck/types";
import { renderWithProviders, type TestLocale } from "@/test/render";

import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";

/**
 * Renders the section for a deck, its average read from `computeDeckStats` as the builder does.
 * The fixture deck's nonland cards average 1.75: 31.42 + 3.13 × 1.75 − 0.28 × 6 = 35.22.
 */
function renderCheck(deck: Deck, locale: TestLocale = "en") {
  const check = buildManaBaseCheck({
    deck,
    averageManaValue: computeDeckStats(deck).avgCmc,
  });
  return renderWithProviders(<ManaBaseCheckPanel check={check} />, { locale });
}

describe("ManaBaseCheckPanel (I-58 slice 3)", () => {
  it("shows the land count, Karsten's formula with the deck's numbers, and where each figure comes from", () => {
    renderCheck(aManaBaseDeck());

    expect(
      screen.getByRole("heading", { name: "Mana base check" })
    ).toBeInTheDocument();
    expect(screen.getByText("34.38")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Shatterskull Smashing // Shatterskull, the Hammer Pass ×1: spell that can be a land, 0.38 of a land each (rarity not stored)"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText("31.42 + 3.13 × 1.75 − 0.28 × 6 = 35.22")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /^Average mana value 1\.75: the nonland cards of the 99, commander excluded/
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Counted: Arcane Signet, Brainstorm, Llanowar Elves, Mind Stone, Rampant Growth, and Sol Ring."
      )
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", {
        name: /How Many Lands Do You Need in Your Deck/,
      })[0]
    ).toHaveAttribute("href", expect.stringContaining("tcgplayer.com"));
  });

  it("gives the reference lines with their sources, and says when one is more than two lands from the formula", () => {
    renderCheck(aManaBaseDeck());

    expect(screen.getByText("41–42")).toBeInTheDocument();
    expect(screen.getByText("38")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /What's an Optimal Mana Curve/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /The Command Zone #658/ })
    ).toHaveAttribute("href", expect.stringContaining("edhrec.com"));
    // 35.22 is 5.78 below 41 and 2.78 below 38: both lines say so.
    expect(
      screen.getAllByText(/^More than two lands from the formula's target/)
    ).toHaveLength(2);
  });

  it("changes nothing in the deck: its only buttons explain it or skip a colour's driver (3.3)", () => {
    renderCheck(aManaBaseDeck());

    expect(
      screen
        .getAllByRole("button")
        .map(
          (button) => button.getAttribute("aria-label") ?? button.textContent
        )
    ).toEqual([
      "About Mana base check",
      "Skip Brainstorm: not needed on curve",
      "Skip Llanowar Elves: not needed on curve",
    ]);
    expect(
      screen.getByText("Read-only: this check changes nothing in your deck.")
    ).toBeInTheDocument();
  });

  it("quotes Karsten's cEDH caveat at Bracket 5, the formula still shown", () => {
    renderCheck(aManaBaseDeck({ targetBracket: 5 }));

    expect(screen.getByText(/won't be useful for cEDH/)).toBeInTheDocument();
    expect(
      screen.getByText("31.42 + 3.13 × 1.75 − 0.28 × 6 = 35.22")
    ).toBeInTheDocument();
  });

  it("says in one line that the check models Commander only, for another format", () => {
    renderCheck(aManaBaseDeck({ format: "modern" }));

    expect(
      screen.getByText(/^The mana base check models Commander only/)
    ).toBeInTheDocument();
    expect(screen.queryByText("34.38")).not.toBeInTheDocument();
  });

  it("reads in French, numbers written the French way", () => {
    renderCheck(aManaBaseDeck(), "fr");

    expect(
      screen.getByRole("heading", { name: "Contrôle de la base de mana" })
    ).toBeInTheDocument();
    expect(screen.getByText("34,38")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Shatterskull Smashing // Shatterskull, the Hammer Pass ×1 : sort pouvant être un terrain, 0,38 terrain chacun (rareté non enregistrée)"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText("31,42 + 3,13 × 1,75 − 0,28 × 6 = 35,22")
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(
        /^Plus de deux terrains d’écart avec la cible de la formule/
      )
    ).toHaveLength(2);
  });
});
