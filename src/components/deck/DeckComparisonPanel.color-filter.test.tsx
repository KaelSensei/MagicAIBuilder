/**
 * I-08, US-08-14-01: a colour filter on the deck comparison, so a player who
 * compares two blue decks sees only the cards they came for. It is view state:
 * it hides rows and changes neither deck.
 *
 * Sociable: the real panel, comparison and catalogs. The decks come in through
 * the panel's own `loadDeck` port.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckComparisonPanel } from "./DeckComparisonPanel";

const COUNTERSPELL = aDeckCard({
  id: "counterspell",
  name: "Counterspell",
  colorIdentity: ["U"],
});
const SWORDS = aDeckCard({
  id: "swords",
  name: "Swords to Plowshares",
  colorIdentity: ["W"],
});
const TEFERI = aDeckCard({
  id: "teferi",
  name: "Teferi, Time Raveler",
  colorIdentity: ["U", "W"],
});
const LIGHTNING_BOLT = aDeckCard({
  id: "bolt",
  name: "Lightning Bolt",
  colorIdentity: ["R"],
});

const NINE_ISLANDS = aDeckCard({
  id: "island",
  name: "Island",
  colorIdentity: ["U"],
  quantity: 9,
});
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });

const COMPARE = { en: "Compare decks", fr: "Comparer les decks" } as const;

/** Compares two decks holding these rows and waits for the result. */
async function compareDecks(
  first: readonly DeckCard[],
  second: readonly DeckCard[],
  locale: TestLocale = "en"
): Promise<void> {
  const decksById = new Map([
    ["deck-a", first],
    ["deck-b", second],
  ]);
  renderWithProviders(
    <DeckComparisonPanel
      decks={[
        { id: "deck-a", name: "Blink" },
        { id: "deck-b", name: "Flicker" },
      ]}
      loadDeck={async (id) => ({ cards: decksById.get(id) ?? [] })}
    />,
    { locale }
  );
  fireEvent.click(screen.getByRole("button", { name: COMPARE[locale] }));
  await screen.findByText(/shared card|cartes? communes?/);
}

function toggle(colour: string): void {
  fireEvent.click(screen.getByRole("button", { name: colour }));
}

/** The card rows on screen, in reading order. */
function cardsOnScreen(): readonly (string | null)[] {
  return screen.queryAllByRole("listitem").map((row) => row.textContent);
}

describe("DeckComparisonPanel, filtering by colour", () => {
  it("leaves only the cards of the chosen colour in the lists", async () => {
    await compareDecks([COUNTERSPELL, SWORDS], []);

    toggle("White");

    expect(cardsOnScreen()).toEqual(["Swords to Plowshares×1"]);
  });

  it("shows the cards of either colour when two are chosen, a card of both colours once", async () => {
    await compareDecks([COUNTERSPELL, SWORDS, TEFERI, LIGHTNING_BOLT], []);

    toggle("White");
    toggle("Red");

    expect(cardsOnScreen()).toEqual([
      "Lightning Bolt×1",
      "Swords to Plowshares×1",
      "Teferi, Time Raveler×1",
    ]);
  });

  it("drops a colour from the filter when it is pressed again", async () => {
    await compareDecks([COUNTERSPELL, SWORDS, LIGHTNING_BOLT], []);
    toggle("White");
    toggle("Red");

    toggle("Red");

    expect(cardsOnScreen()).toEqual(["Swords to Plowshares×1"]);
  });

  it("shows the cards without a colour when Colorless is chosen", async () => {
    await compareDecks([COUNTERSPELL, SOL_RING], []);

    toggle("Colorless");

    expect(cardsOnScreen()).toEqual(["Sol Ring×1"]);
  });

  it("says how many cards the filter hides, a card listed in two sections once", async () => {
    await compareDecks(
      [COUNTERSPELL, SWORDS, NINE_ISLANDS],
      [{ ...NINE_ISLANDS, quantity: 4 }, LIGHTNING_BOLT]
    );

    toggle("White");

    expect(cardsOnScreen()).toEqual(["Swords to Plowshares×1"]);
    expect(screen.getByRole("status").textContent).toBe("3 cards hidden");
  });

  it("shows every card again once the filter is cleared", async () => {
    await compareDecks([COUNTERSPELL, SWORDS], [LIGHTNING_BOLT]);
    const everyCard = cardsOnScreen();
    toggle("White");
    toggle("Red");

    toggle("All colors");

    expect(cardsOnScreen()).toEqual(everyCard);
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("names the filter and each choice with a word, in French too", async () => {
    await compareDecks([COUNTERSPELL], [SWORDS], "fr");

    const filter = screen.getByRole("group", {
      name: "Filtrer les cartes par couleur",
    });
    toggle("Bleu");

    expect(
      within(filter)
        .getAllByRole("button")
        .map((button) => [
          button.textContent,
          button.getAttribute("aria-pressed"),
        ])
    ).toEqual([
      ["Toutes les couleurs", "false"],
      ["WBlanc", "false"],
      ["UBleu", "true"],
      ["BNoir", "false"],
      ["RRouge", "false"],
      ["GVert", "false"],
      ["CIncolore", "false"],
    ]);
    expect(within(filter).getByRole("status").textContent).toBe(
      "1 carte masquée"
    );
  });
});
