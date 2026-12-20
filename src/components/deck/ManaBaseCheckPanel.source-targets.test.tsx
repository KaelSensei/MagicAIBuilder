/**
 * The Mana base check names each colour's source target, its entry in Karsten's 99-card column,
 * the spell that drives it and the cards behind it (I-58 requirements 3.1 to 3.4 and 3.7).
 */
import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { buildManaBaseCheck } from "@/lib/deck/mana-base-check";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders, type TestLocale } from "@/test/render";

import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";

/** A deck row with a name and a mana cost. */
function aRow(
  name: string,
  manaCost: string,
  overrides: Partial<DeckCard> = {}
): DeckCard {
  return aDeckCard({ id: `row-${name}`, name, manaCost, ...overrides });
}

/** Seventeen of a basic land, which asks for no colour. */
function basics(name: "Plains" | "Island"): DeckCard {
  return aRow(name, "", {
    typeLine: `Basic Land — ${name}`,
    category: "land",
    quantity: 17,
  });
}

/** An Azorius deck under Raff Capashen, a gold commander. */
function anAzoriusDeck(cards: readonly DeckCard[]): Deck {
  return aDeck({
    commander: aRow("Raff Capashen, Ship's Mage", "{2}{W}{U}", {
      category: "commander",
    }),
    cards: [basics("Plains"), basics("Island"), ...cards],
  });
}

/** Wrath of God drives white, Counterspell blue; an X spell and a hybrid one are not placed. */
function aControlDeck(): Deck {
  return anAzoriusDeck([
    aRow("Wrath of God", "{2}{W}{W}"),
    aRow("Swords to Plowshares", "{W}"),
    aRow("Counterspell", "{U}{U}"),
    aRow("Brainstorm", "{U}"),
    aRow("Stroke of Genius", "{X}{2}{U}"),
    aRow("Spectral Procession", "{2/W}{2/W}{2/W}"),
  ]);
}

/** Brainstorm drives blue; four lands that make it cannot be the first land, and one of them, a Lair, enters untapped. */
function aDeckWithLandsThatNeedAnother(): Deck {
  const aLand = (name: string, oracleText: string) =>
    aRow(name, "", { typeLine: "Land", category: "land", oracleText });
  return anAzoriusDeck([
    aRow("Brainstorm", "{U}"),
    aLand(
      "Azorius Chancery",
      "This land enters tapped.\nWhen this land enters, return a land you control to its owner's hand.\n{T}: Add {W}{U}."
    ),
    aLand(
      "Dromar's Cavern",
      "When this land enters, sacrifice it unless you return a non-Lair land you control to its owner's hand.\n{T}: Add {W}, {U}, or {B}."
    ),
    aLand(
      "Lake of the Dead",
      "If this land would enter, sacrifice a Swamp instead. If you do, put this land onto the battlefield. If you don't, put it into its owner's graveyard.\n{T}: Add {B}.\n{T}, Sacrifice a Swamp: Add {B}{B}{B}{B}."
    ),
    aLand(
      "Rupture Spire",
      "This land enters tapped.\nWhen this land enters, sacrifice it unless you pay {1}.\n{T}: Add one mana of any color."
    ),
    aLand(
      "Gateway Plaza",
      "This land enters tapped.\nWhen this land enters, sacrifice it unless you pay {1}.\n{T}: Add one mana of any color."
    ),
  ]);
}

/** Renders the section for a deck, its average read from `computeDeckStats` as the builder does. */
function renderCheck(deck: Deck, locale: TestLocale = "en") {
  const check = buildManaBaseCheck({
    deck,
    averageManaValue: computeDeckStats(deck).avgCmc,
  });
  return renderWithProviders(<ManaBaseCheckPanel check={check} />, { locale });
}

describe("ManaBaseCheckPanel: source targets (I-58 slice 3)", () => {
  it("names each colour's target, its entry in Karsten's column and the spell that drives it", () => {
    renderCheck(aControlDeck());

    expect(
      screen.getByRole("heading", { name: "Sources per colour" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "White ({W}): 26 sources for {2}{W}{W} (Karsten 2022, 99-card column, entry 2CC), driven by Wrath of God."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Blue ({U}): 30 sources for {U}{U} (Karsten 2022, 99-card column, entry CC), driven by Counterspell."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /How Many Sources Do You Need to Consistently Cast Your Spells\? A 2022 Update/,
      })
    ).toHaveAttribute("href", expect.stringContaining("tcgplayer.com"));
  });

  it("says when the commander drives a colour, when the driver is gold, and when a cost is past the table", () => {
    renderCheck(anAzoriusDeck([aRow("Inkwell Leviathan", "{7}{U}{U}")]));

    expect(
      screen.getByText(
        "White ({W}): 17 sources for {2}{W}{U} (Karsten 2022, 99-card column, entry 3C), driven by your commander, Raff Capashen, Ship's Mage."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "16 from the entry, plus one: Raff Capashen, Ship's Mage is gold, and Karsten adds one source to each colour of a gold spell."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Blue ({U}): 20 sources for {7}{U}{U} (Karsten 2022, 99-card column, entry 5CC), driven by Inkwell Leviathan."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "7CC is past the table: the check uses 5CC, the published entry with the same pips and the nearest lower mana value. Nothing is extrapolated."
      )
    ).toBeInTheDocument();
  });

  it("lists a colour's cards by mana value and pips in a table that stays folded until opened", async () => {
    renderCheck(aControlDeck());
    const summary = screen.getByText(
      "White ({W}): 3 cards by mana value and pips"
    );

    expect(summary.closest("details")).not.toHaveAttribute("open");
    await userEvent.setup().click(summary);

    const table = screen.getByRole("table", {
      name: "White ({W}): cards by mana value and pips",
    });
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => row.textContent)
    ).toEqual([
      "Mana valuePipsSourcesCards",
      "4226Wrath of God",
      "1119Swords to Plowshares",
      "4116Raff Capashen, Ship's Mage · commander · gold, +1 source",
    ]);
  });

  // WCAG 2.2 SC 2.5.8: a target at least 24 px tall. The summary spans the section, but at
  // 390 px it was 13.75 px tall, one line of its 10 px note text.
  it("makes each demand table's fold control a target 24 px tall", () => {
    renderCheck(aControlDeck());

    expect(
      screen.getByText("White ({W}): 3 cards by mana value and pips")
    ).toHaveClass("min-h-6");
  });

  it("names each card the table cannot place, with the reason", () => {
    renderCheck(aControlDeck());

    expect(screen.getByText("Not in the table")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Spectral Procession {2/W}{2/W}{2/W}: hybrid pips, which either half of the symbol can pay; for two colours, Karsten counts their sources together. They set no single colour's target."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Stroke of Genius {X}{2}{U}: an X cost. Karsten counts it as the lands you expect to tap for it, a number for you to choose."
      )
    ).toBeInTheDocument();
  });

  it("names a card whose cost holds a mana symbol the check cannot read", () => {
    renderCheck(anAzoriusDeck([aRow("Unreadable Symbol", "{1}{HW}{W}")]));

    expect(
      screen.getByText(
        "Unreadable Symbol {1}{HW}{W}: a mana symbol the check cannot read, so the cost has no known mana value and none of its pips sets a target."
      )
    ).toBeInTheDocument();
  });

  it("says no colour has a target when no spell asks for coloured mana the table can place", () => {
    renderCheck(
      aDeck({
        commander: aRow("Kozilek, the Great Distortion", "{8}{C}{C}", {
          category: "commander",
        }),
        cards: [
          aRow("Sol Ring", "{1}"),
          aRow("Wastes", "", { typeLine: "Basic Land", quantity: 30 }),
        ],
      })
    );

    expect(
      screen.getByText(
        "No colour has a target: no spell in the deck asks for coloured mana the table can place."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Kozilek, the Great Distortion {8}{C}{C}: colourless pips, which Karsten counts as a colour of their own. They set no single colour's target."
      )
    ).toBeInTheDocument();
  });

  it("states no probability except Karsten's own definition of consistent", () => {
    renderCheck(aControlDeck());

    expect(screen.getAllByText(/%/).map((node) => node.textContent)).toEqual([
      "Karsten calls a mana base consistent for a spell of mana value M when it holds the spell's coloured sources by turn M at least (89 + M)% of the time on the play, given M lands by then. His 99-card column assumes 41 lands, Commander's free mulligan and the free draw. The check states no other probability.",
    ]);
  });

  it("reads in French", async () => {
    renderCheck(aControlDeck(), "fr");

    expect(
      screen.getByRole("heading", { name: "Sources par couleur" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Blanc ({W}) : 26 sources pour {2}{W}{W} (Karsten 2022, colonne des decks de 99 cartes, entrée 2CC), imposées par Wrath of God."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Hors de la table")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Stroke of Genius {X}{2}{U} : un coût en X. Karsten le compte comme les terrains que vous pensez engager pour le lancer, un nombre à votre choix."
      )
    ).toBeInTheDocument();
    await userEvent
      .setup()
      .click(
        screen.getByText(
          "Blanc ({W}) : 3 cartes par valeur de mana et symboles"
        )
      );
    expect(
      screen.getByRole("table", {
        name: "Blanc ({W}) : cartes par valeur de mana et symboles",
      })
    ).toBeInTheDocument();
  });

  it("puts each colour's land sources now beside its target, naming the lands that enter tapped (3.5, 3.6)", () => {
    renderCheck(
      anAzoriusDeck([
        aRow("Wrath of God", "{2}{W}{W}"),
        aRow("Counterspell", "{U}{U}"),
        aRow("Azorius Guildgate", "", {
          typeLine: "Land — Gate",
          category: "land",
          oracleText: "This land enters tapped.\n{T}: Add {W} or {U}.",
          quantity: 2,
        }),
      ])
    );

    expect(
      screen.getByText(
        "Now: 19 lands make {W}. 2 of them enter tapped and count from turn 2: Azorius Guildgate."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Now: 19 lands make {U}. 2 of them enter tapped and count from turn 2: Azorius Guildgate."
      )
    ).toBeInTheDocument();
  });

  it("leaves the tapped lands out for a one-mana driver, and says so (3.6)", () => {
    renderCheck(
      anAzoriusDeck([
        aRow("Brainstorm", "{U}"),
        aRow("Azorius Guildgate", "", {
          typeLine: "Land — Gate",
          category: "land",
          oracleText: "This land enters tapped.\n{T}: Add {W} or {U}.",
          quantity: 2,
        }),
      ])
    );

    expect(
      screen.getByText(
        "Brainstorm costs one mana, so a land that always enters tapped or cannot be your first land does not count for it. Lands that count: 17 of 19."
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Raff Capashen.*costs one mana/)
    ).not.toBeInTheDocument();
  });

  it("says in French which lands a one-mana driver leaves out", () => {
    renderCheck(
      anAzoriusDeck([
        aRow("Brainstorm", "{U}"),
        aRow("Azorius Guildgate", "", {
          typeLine: "Land — Gate",
          category: "land",
          oracleText: "This land enters tapped.\n{T}: Add {W} or {U}.",
        }),
      ]),
      "fr"
    );

    expect(
      screen.getByText(
        "Brainstorm coûte un mana : un terrain qui arrive toujours engagé ou qui ne peut pas être votre premier terrain ne compte pas pour lui. Terrains qui comptent : 17 sur 18."
      )
    ).toBeInTheDocument();
  });

  it("names each class of land that cannot be the first land, and does not count an untapped one on turn 1 (3.8)", () => {
    renderCheck(aDeckWithLandsThatNeedAnother());

    expect(
      screen.getByText(
        "Brainstorm costs one mana, so a land that always enters tapped or cannot be your first land does not count for it. Lands that count: 17 of 21."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Cannot be your first land, because they need another land to return to your hand: Azorius Chancery and Dromar's Cavern."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Cannot be your first land, because it needs at least one other land to sacrifice: Lake of the Dead."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Cannot be your first land, because they are sacrificed unless another source pays their mana: Gateway Plaza and Rupture Spire."
      )
    ).toBeInTheDocument();
  });

  it("names them in French", () => {
    renderCheck(aDeckWithLandsThatNeedAnother(), "fr");

    expect(
      screen.getByText(
        "Ne peut pas être votre premier terrain, car il lui faut au moins un autre terrain à sacrifier : Lake of the Dead."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ne peuvent pas être votre premier terrain, car ils sont sacrifiés si une autre source ne paie pas leur mana : Gateway Plaza et Rupture Spire."
      )
    ).toBeInTheDocument();
  });

  it.each([
    [
      "en",
      "Cannot be your first land, because it is sacrificed unless another source pays its mana: Rupture Spire.",
    ],
    [
      "fr",
      "Ne peut pas être votre premier terrain, car il est sacrifié si une autre source ne paie pas son mana : Rupture Spire.",
    ],
  ] as const)(
    "names a single land that asks for mana to stay, in the singular (%s)",
    (locale, sentence) => {
      renderCheck(
        anAzoriusDeck([
          aRow("Brainstorm", "{U}"),
          aRow("Rupture Spire", "", {
            typeLine: "Land",
            category: "land",
            oracleText:
              "This land enters tapped.\nWhen this land enters, sacrifice it unless you pay {1}.\n{T}: Add one mana of any color.",
          }),
        ]),
        locale
      );

      expect(screen.getByText(sentence)).toBeInTheDocument();
    }
  );

  it.each([
    [
      "en",
      "Cannot be your first land, because each needs at least one other land to sacrifice: Lotus Field and Lotus Vale.",
    ],
    [
      "fr",
      "Ne peuvent pas être votre premier terrain, car il faut à chacun au moins un autre terrain à sacrifier : Lotus Field et Lotus Vale.",
    ],
  ] as const)(
    "names two lands that sacrifice others as they enter, in the plural (%s)",
    (locale, sentence) => {
      const aLand = (name: string, oracleText: string) =>
        aRow(name, "", { typeLine: "Land", category: "land", oracleText });
      renderCheck(
        anAzoriusDeck([
          aRow("Brainstorm", "{U}"),
          aLand(
            "Lotus Field",
            "Hexproof\nThis land enters tapped.\nWhen this land enters, sacrifice two lands.\n{T}: Add three mana of any one color."
          ),
          aLand(
            "Lotus Vale",
            "If this land would enter, sacrifice two untapped lands instead. If you do, put this land onto the battlefield. If you don't, put it into its owner's graveyard.\n{T}: Add three mana of any one color."
          ),
        ]),
        locale
      );

      expect(screen.getByText(sentence)).toBeInTheDocument();
    }
  );

  it("says nothing about first lands when every land can be one", () => {
    renderCheck(aControlDeck());

    expect(screen.queryByText(/first land/)).not.toBeInTheDocument();
  });

  it("says in French how many lands make a colour now", () => {
    renderCheck(aControlDeck(), "fr");

    expect(
      screen.getByText("Actuellement : 17 terrains produisent {W}.")
    ).toBeInTheDocument();
  });
});
