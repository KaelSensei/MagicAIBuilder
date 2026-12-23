/**
 * The companion's row above the deck list, in the player's language (I-04 AC-04-07): the rule the
 * companion sets, what breaks it, and the hint of a deck without a companion.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { CompanionZone } from "./CompanionZone";

/** The row of a deck led by a mana value 1 white commander, beside this companion. */
function renderZone(
  companion: Deck["companion"],
  locale: TestLocale,
  cards: Deck["cards"] = []
): void {
  const commander = aDeckCard({
    name: "Isamaru, Hound of Konda",
    typeLine: "Legendary Creature — Dog",
    cmc: 1,
    colorIdentity: ["W"],
  });
  renderWithIntl(
    <CompanionZone deck={aDeck({ commander, companion, cards })} />,
    {
      locale,
    }
  );
}

const RULES: readonly (readonly [name: string, en: string, fr: string])[] = [
  [
    "Lurrus of the Dream-Den",
    "Each permanent card's mana value ≤ 2",
    "Valeur de mana de 2 ou moins sur chaque carte de permanent",
  ],
  [
    "Gyruda, Doom of Depths",
    "Each nonland card's mana value is even",
    "Valeur de mana paire sur chaque carte non-terrain",
  ],
  [
    "Jegantha, the Wellspring",
    "Each mana cost must contain no more than one of each mana symbol",
    "Chaque coût de mana contient au plus un exemplaire de chaque symbole de mana",
  ],
  [
    "Obosh, the Preypiercer",
    "Starting deck must have only odd mana values among nonland cards",
    "Le deck de départ n’a que des valeurs de mana impaires sur ses cartes non-terrain",
  ],
  [
    "Umori, the Collector",
    "Deck must share a single card type among nonland permanents",
    "Les permanents non-terrain du deck partagent un même type de carte",
  ],
  [
    "Yorion, Sky Nomad",
    "Deck must contain at least 61 cards for Commander",
    "Le deck doit contenir au moins 61 cartes en Commander",
  ],
  [
    "Zirda, the Dawnwaker",
    "Deck must satisfy Zirda's Companion deck-building rule (see Oracle text)",
    "Le deck doit respecter la règle de construction de Zirda (voir son texte Oracle)",
  ],
  [
    "A Later Companion",
    "Verify your deck matches this card's Companion rule (Oracle text)",
    "Vérifiez que votre deck respecte la règle de compagnon de cette carte (texte Oracle)",
  ],
];

describe("CompanionZone: the player's language", () => {
  it.each(RULES)(
    "gives the rule of %s in English and in French",
    (name, en, fr) => {
      const companion = aDeckCard({
        name,
        oracleText: "Companion — A deck-building rule.",
        category: "companion",
      });

      renderZone(companion, "en");
      expect(screen.getByText(en)).toBeInTheDocument();

      renderZone(companion, "fr");
      expect(screen.getByText(fr)).toBeInTheDocument();
    }
  );

  it("says in French what the deck breaks", () => {
    renderZone(
      aDeckCard({
        name: "Lurrus of the Dream-Den",
        colorIdentity: ["W", "B"],
        category: "companion",
      }),
      "fr",
      [aDeckCard({ name: "Sun Titan", typeLine: "Creature — Giant", cmc: 6 })]
    );

    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent)
    ).toEqual([
      "L’identité couleur du compagnon (B) sort de celle du commandant",
      "Le compagnon demande une valeur de mana de 2 ou moins sur chaque carte de permanent. À vérifier : Sun Titan",
    ]);
  });

  it("names the search button by its French name when there is no companion", () => {
    renderZone(null, "fr");

    expect(screen.getByText("Compagnon")).toBeInTheDocument();
    expect(screen.queryByText(/Companion/)).toBeNull();
  });

  it("titles the row in French", () => {
    renderZone(aDeckCard({ name: "Gyruda, Doom of Depths" }), "fr");

    expect(screen.getByText(/^Compagnon/)).toHaveTextContent(
      "Compagnon (réserve)"
    );
  });
});
