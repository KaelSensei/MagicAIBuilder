/**
 * The companion's row above the deck list, in the player's language (I-04 AC-04-07): the rule the
 * companion sets and what breaks it. A deck without a companion has no row.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { CompanionZone } from "./CompanionZone";

/** The row of a deck led by a mana value 1 white commander, beside this companion. */
function renderZone(
  companion: DeckCard,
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
    "Kaheera, the Orphanguard",
    "Each creature card is a Cat, Elemental, Nightmare, Dinosaur or Beast",
    "Chaque carte de créature est un Chat, un Élémental, un Cauchemar, un Dinosaure ou une Bête",
  ],
  [
    "Keruga, the Macrosage",
    "Each nonland card's mana value is 3 or greater",
    "Valeur de mana de 3 ou plus sur chaque carte non-terrain",
  ],
  [
    "Lutri, the Spellchaser",
    "Each nonland card has a different name",
    "Chaque carte non-terrain a un nom différent",
  ],
  [
    "Umori, the Collector",
    "All nonland cards share a card type",
    "Toutes les cartes non-terrain partagent un même type de carte",
  ],
  [
    "Yorion, Sky Nomad",
    "At least 20 cards more than the minimum deck size",
    "Au moins 20 cartes de plus que la taille de deck minimale",
  ],
  [
    "Zirda, the Dawnwaker",
    "Each permanent card has an activated ability (check each card's text)",
    "Chaque carte de permanent a une capacité activée (à vérifier sur le texte de chaque carte)",
  ],
  [
    "A Later Companion",
    "Verify your deck matches this card's Companion rule (Oracle text)",
    "Vérifiez que votre deck respecte la règle de compagnon de cette carte (texte Oracle)",
  ],
];

describe("CompanionZone: a deck switched to a format without a commander", () => {
  const isamaru = aDeckCard({
    name: "Isamaru, Hound of Konda",
    colorIdentity: ["W"],
  });

  it("does not send the player to a Companion button its search does not have", () => {
    const { container } = renderWithIntl(
      <CompanionZone deck={aDeck({ format: "pauper", commander: isamaru })} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  // CR 903.5c: colour identity limits a Commander deck, and no other.
  it("keeps the companion it had, with its clear button and no word on the commander's colours", () => {
    renderWithIntl(
      <CompanionZone
        deck={aDeck({
          format: "modern",
          commander: isamaru,
          companion: aDeckCard({
            name: "Lurrus of the Dream-Den",
            colorIdentity: ["W", "B"],
            category: "companion",
          }),
        })}
      />
    );

    expect(screen.getByText("Lurrus of the Dream-Den")).toBeVisible();
    expect(screen.getByRole("button", { name: "Clear" })).toBeVisible();
    expect(screen.queryByText(/commander/i)).not.toBeInTheDocument();
  });
});

// Rule 906.13 (https://oathbreakermtg.org/rules/, read 2026-12-23): no companion works there.
describe("CompanionZone: an Oathbreaker deck", () => {
  const karn = aDeckCard({ name: "Karn Liberated", colorIdentity: [] });
  const lurrus = aDeckCard({
    name: "Lurrus of the Dream-Den",
    oracleText: "Companion — A deck-building rule.",
    category: "companion",
  });

  it("does not invite the player to choose a companion", () => {
    const { container } = renderWithIntl(
      <CompanionZone deck={aDeck({ format: "oathbreaker", commander: karn })} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("keeps the companion it holds, says that it does not work there, and gives no rule to follow", () => {
    renderWithIntl(
      <CompanionZone
        deck={aDeck({
          format: "oathbreaker",
          commander: karn,
          companion: lurrus,
        })}
      />
    );

    expect(screen.getByText("Lurrus of the Dream-Den")).toBeVisible();
    expect(screen.getByRole("button", { name: "Clear" })).toBeVisible();
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent)
    ).toEqual([
      "No companion works in Oathbreaker: abilities that refer to cards outside the game do nothing there (rule 906.13). The card can still be played in the deck.",
    ]);
    expect(
      screen.queryByText("Each permanent card's mana value ≤ 2")
    ).not.toBeInTheDocument();
  });

  it("says so too once the deck has lost its Oathbreaker", () => {
    renderWithIntl(
      <CompanionZone
        deck={aDeck({
          format: "oathbreaker",
          commander: null,
          companion: lurrus,
        })}
      />
    );

    expect(screen.getByRole("listitem")).toHaveTextContent(
      /^No companion works in Oathbreaker/
    );
  });
});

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

  it("says in French that Yorion can never accompany a Commander deck", () => {
    renderZone(aDeckCard({ name: "Yorion, Sky Nomad" }), "fr");

    expect(screen.getByRole("listitem")).toHaveTextContent(
      "Ce compagnon n’est jamais utilisable ici : il demande 20 cartes de plus que la taille de deck minimale, et ce deck doit en compter exactement 100"
    );
  });

  // I-37: the cards have the height; the search says how to choose one (`CompanionPickHint`).
  it("takes no room above the cards while the deck has no companion", () => {
    const { container } = renderWithIntl(
      <CompanionZone
        deck={aDeck({ commander: aDeckCard({ colorIdentity: ["W"] }) })}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("titles the row in French", () => {
    renderZone(aDeckCard({ name: "Gyruda, Doom of Depths" }), "fr");

    expect(screen.getByText(/^Compagnon/)).toHaveTextContent(
      "Compagnon (réserve)"
    );
  });
});

describe("CompanionZone: how serious its warnings are", () => {
  const statusShown = () =>
    document.querySelector("[data-status]")?.getAttribute("data-status");

  // CR 903.5c: a companion outside the commander's colour identity is not allowed.
  it("marks a companion outside the commander's colours as an error, by its icon", () => {
    renderZone(
      aDeckCard({ name: "Lurrus of the Dream-Den", colorIdentity: ["W", "B"] }),
      "en"
    );

    expect(statusShown()).toBe("error");
  });

  it("marks a card that breaks the companion's rule as a warning, by its icon", () => {
    renderZone(
      aDeckCard({ name: "Lurrus of the Dream-Den", colorIdentity: ["W"] }),
      "en",
      [aDeckCard({ name: "Sun Titan", typeLine: "Creature — Giant", cmc: 6 })]
    );

    expect(statusShown()).toBe("warn");
  });
});
