/**
 * The Mana base check shows each colour's partial sources, each kind on its own line, and the
 * colour's sources now with them (I-58 requirement 3.5).
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";

import { addedRow, KAZUULS_FURY } from "@/lib/deck/fixtures/land-shape-cards";
import { aManaBaseDeck } from "@/lib/deck/fixtures/mana-base-deck";
import { buildManaBaseCheck } from "@/lib/deck/mana-base-check";
import type { Deck } from "@/lib/deck/types";
import { renderWithProviders, type TestLocale } from "@/test/render";

import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";

/** The mana base deck, green driven by a three-drop, with a Fellwar Stone. */
function aGreenRampDeck(): Deck {
  const deck = aManaBaseDeck();
  deck.cards.push(
    addedRow(
      {
        id: "scry-Wood Growth",
        layout: "normal",
        name: "Wood Growth",
        type_line: "Sorcery",
        mana_cost: "{1}{G}{G}",
        cmc: 3,
        oracle_text: "You gain 1 life.",
        color_identity: ["G"],
      },
      { id: "row-wood-growth" }
    ),
    addedRow(
      {
        id: "scry-Fellwar Stone",
        layout: "normal",
        name: "Fellwar Stone",
        type_line: "Artifact",
        mana_cost: "{2}",
        cmc: 2,
        oracle_text:
          "{T}: Add one mana of any color that a land an opponent controls could produce.",
        color_identity: [],
      },
      { id: "row-fellwar" }
    )
  );
  return deck;
}

/** Renders the check of a deck. */
function renderCheck(deck: Deck, locale: TestLocale = "en") {
  const check = buildManaBaseCheck({ deck, averageManaValue: 2 });
  return renderWithProviders(<ManaBaseCheckPanel check={check} />, { locale });
}

describe("ManaBaseCheckPanel: partial sources (I-58 requirement 3.5)", () => {
  it("lists each partial-source kind on its own line with its weight, and the colour's sources now", () => {
    renderCheck(aGreenRampDeck());

    expect(
      screen.getByText("Signets: 1 × 0.75 = 0.75 (Arcane Signet).")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Mana dorks: 1 × 0.5 = 0.5 (Llanowar Elves).")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Two-mana land ramp: 1 × 0.75 = 0.75 (Rampant Growth).")
    ).toBeInTheDocument();
    expect(screen.getByText("{G} sources now: 36.")).toBeInTheDocument();
    expect(
      screen.getByText(/depend on the opponents’ lands: .*Fellwar Stone/)
    ).toBeInTheDocument();
  });

  it("says why a kind does not count for a one-mana driver", () => {
    renderCheck(aManaBaseDeck());

    expect(
      screen.getByText(
        "Mana dorks: 1 × 0.5, not counted: Llanowar Elves costs one mana, and these cannot pay for it on turn 1 (Llanowar Elves)."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Signets: 1 × 0.75, not counted: Karsten counts them for spells of mana value 3 or more, and Llanowar Elves costs 1 (Arcane Signet)."
      )
    ).toBeInTheDocument();
  });

  it("counts only the untapped spells that can be lands for a one-mana driver, and says so (3.6)", () => {
    const deck = aManaBaseDeck();
    deck.cards.push(
      addedRow(
        {
          id: "scry-Spark Variant",
          layout: "normal",
          name: "Spark Variant",
          type_line: "Instant",
          mana_cost: "{R}",
          cmc: 1,
          oracle_text: "It deals 1 damage to any target.",
          color_identity: ["R"],
        },
        { id: "row-spark" }
      ),
      addedRow(KAZUULS_FURY, { id: "row-kazuul" })
    );
    renderCheck(deck);

    expect(
      screen.getByText(
        "Spells that can be lands: 1 of 2 enters untapped, 1 × 0.8 = 0.8: Spark Variant costs one mana, and the others enter tapped (Kazuul's Fury // Kazuul's Cliffs and Shatterskull Smashing // Shatterskull, the Hammer Pass)."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("{R} sources now: 0.8.")).toBeInTheDocument();
  });

  it("says in French, in one wording for every kind, why a kind does not count", () => {
    renderCheck(aManaBaseDeck(), "fr");

    expect(
      screen.getByText(
        "Accélération par terrain à deux manas : 1 × 0,75, hors du compte : Karsten ne compte ces cartes que pour les sorts de valeur de mana 3 ou plus, et Llanowar Elves coûte 1 (Rampant Growth)."
      )
    ).toBeInTheDocument();
  });

  it("shows no partial-source list and no second sources figure for a colour without partial sources", () => {
    const { container } = renderCheck(aManaBaseDeck());

    expect(screen.queryByText(/\{U\} sources now/)).not.toBeInTheDocument();
    expect(container.querySelectorAll("ul:empty")).toHaveLength(0);
  });

  it("reads in French", () => {
    renderCheck(aGreenRampDeck(), "fr");

    expect(
      screen.getByText("Signets : 1 × 0,75 = 0,75 (Arcane Signet).")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Créatures à mana : 1 × 0,5 = 0,5 (Llanowar Elves).")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Sources de {G} actuellement : 36.")
    ).toBeInTheDocument();
  });
});
