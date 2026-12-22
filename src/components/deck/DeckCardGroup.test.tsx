/**
 * The headings of the deck's groups in the player's language. A group is
 * stored folded under its key, so its heading must change with the language and
 * its key must not.
 *
 * Sociable: the groups are the ones `groupCards` returns, and the folds go
 * through the real preferences store.
 */
import { DndContext } from "@dnd-kit/core";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { groupCards, type GroupBy } from "@/lib/deck/sort";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckCardGroup } from "./DeckCardGroup";

/** One card per colour, a two-colour one and a colourless one. */
const CARDS = [
  { cmc: 0, colorIdentity: ["W"] },
  { cmc: 1, colorIdentity: ["U"] },
  { cmc: 2, colorIdentity: ["B"] },
  { cmc: 6, colorIdentity: ["R"] },
  { cmc: 7, colorIdentity: ["G"] },
  { cmc: 15, colorIdentity: [] },
  { cmc: 1, colorIdentity: ["W", "U"] },
].map((card, index) =>
  aDeckCard({ id: `row-${index}`, name: `Card ${index}`, ...card })
);

/** Shows the headings the grouping gives {@link CARDS}. */
function renderGroups(groupBy: GroupBy, locale: TestLocale) {
  return renderWithProviders(
    <DndContext>
      {groupCards(CARDS, groupBy).map((group) => (
        <DeckCardGroup key={group.key} deckId="deck-1" group={group}>
          {group.cards.map((card) => card.name).join(", ")}
        </DeckCardGroup>
      ))}
    </DndContext>,
    { locale }
  );
}

/** Each heading's first words, without its count and its subtotal. */
function headings(): (string | null | undefined)[] {
  return screen
    .getAllByRole("button")
    .map((button) => button.querySelector("span")?.textContent);
}

describe("the headings of the deck's groups", () => {
  beforeEach(() => {
    useDeckViewPreferencesStore.setState({ foldedGroups: {} });
  });

  it.each([
    {
      locale: "en",
      groupBy: "color",
      expected: [
        "White",
        "Blue",
        "Black",
        "Red",
        "Green",
        "Multicolor",
        "Colorless",
      ],
    },
    {
      locale: "fr",
      groupBy: "color",
      expected: [
        "Blanc",
        "Bleu",
        "Noir",
        "Rouge",
        "Vert",
        "Multicolore",
        "Incolore",
      ],
    },
    {
      locale: "en",
      groupBy: "cmc",
      expected: ["0 CMC", "1 CMC", "2 CMC", "6 CMC", "7+ CMC"],
    },
    {
      locale: "fr",
      groupBy: "cmc",
      expected: ["CMC 0", "CMC 1", "CMC 2", "CMC 6", "CMC 7+"],
    },
    { locale: "en", groupBy: "none", expected: ["All Cards"] },
    { locale: "fr", groupBy: "none", expected: ["Toutes les cartes"] },
  ] as const)(
    "grouped by $groupBy, read in $locale",
    ({ locale, groupBy, expected }) => {
      renderGroups(groupBy, locale);

      expect(headings()).toEqual(expected);
    }
  );

  it("keep a folded group folded when the player changes language", () => {
    const english = renderGroups("color", "en");
    fireEvent.click(screen.getByRole("button", { name: /^Blue/ }));
    english.unmount();

    renderGroups("color", "fr");

    expect(screen.getByRole("button", { name: /^Bleu/ })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    expect(screen.getByRole("button", { name: /^Blanc/ })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
  });
});
