import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import type { DeckFormat } from "@/lib/deck/formats";
import { apiDeckToStoreDeck } from "@/lib/deck/store-factories";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { renderWithIntl } from "@/test/render-with-intl";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

import { getDeckPresentationManaColors, HomeDeckCard } from "./HomeDeckCard";

/** A legendary creature for the command zone, with the colour identity under test. */
function makeCard(
  id: string,
  name: string,
  colorIdentity: readonly string[]
): DeckCard {
  return aDeckCard({
    id,
    name,
    typeLine: "Legendary Creature",
    colorIdentity: [...colorIdentity],
    category: "commander",
  });
}

/** A deck led by these commanders, with fixed dates so the card's text never depends on the clock. */
function makeDeck(options?: {
  readonly commander?: DeckCard | null;
  readonly partner?: DeckCard | null;
}): Deck {
  return aDeck({
    commander: options?.commander ?? null,
    partner: options?.partner ?? null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-02T00:00:00Z"),
  });
}

/** The card's "B3" tag, with the words a screen reader hears before it. */
const bracketTag = (): HTMLElement => screen.getByText(/^B\d( ⚙)?$/);

describe("getDeckPresentationManaColors", () => {
  it("returns empty when the deck has no commander", () => {
    expect(getDeckPresentationManaColors(makeDeck())).toEqual([]);
  });

  // Scryfall lists an identity in alphabetical order; a player reads WUBRG.
  it("puts the commander's identity in WUBRG order", () => {
    const deck = makeDeck({
      commander: makeCard("cmd", "Atraxa", ["G", "B", "U", "W"]),
    });

    expect(getDeckPresentationManaColors(deck)).toEqual(["W", "U", "B", "G"]);
  });

  it("merges commander and partner identity without duplicates, in WUBRG order", () => {
    const deck = makeDeck({
      commander: makeCard("cmd", "Thrasios", ["U", "G"]),
      partner: makeCard("partner", "Kraum", ["U", "R"]),
    });

    expect(getDeckPresentationManaColors(deck)).toEqual(["U", "R", "G"]);
  });

  it("falls back to colorless for a colorless commander", () => {
    const deck = makeDeck({
      commander: makeCard("cmd", "Kozilek", []),
    });

    expect(getDeckPresentationManaColors(deck)).toEqual(["C"]);
  });
});

describe("HomeDeckCard", () => {
  it("separates deck identity from its at-a-glance status", () => {
    const deck = makeDeck({
      commander: makeCard("cmd", "Atraxa", ["W", "U", "B", "G"]),
    });

    renderWithIntl(
      <HomeDeckCard
        deck={deck}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />
    );

    expect(screen.getByTestId("deck-identity")).toHaveTextContent("Test Deck");
    // CR 903.5a: the commander counts toward the deck, as the editor counts it.
    expect(screen.getByTestId("deck-status")).toHaveTextContent(
      "1 / 100 cards"
    );
  });

  it("shows a listed deck whose 30 Forests are one row as 100 cards", () => {
    const listed = apiDeckToStoreDeck({
      ...emptyApiDeck("deck-1", "Talrand Spells"),
      cards: [
        {
          ...makeCard("row-talrand", "Talrand, Sky Summoner", ["U"]),
          deckId: "deck-1",
          scryfallId: "sf-talrand",
          isCommander: true,
          isPartner: false,
          zone: "main",
        },
      ],
      // The commander, one row of 30 Forests and 69 single cards.
      _count: { cards: 71 },
      cardCopyCount: 100,
    });

    renderWithIntl(
      <HomeDeckCard
        deck={listed}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />
    );

    expect(screen.getByTestId("deck-status")).toHaveTextContent(
      "100 / 100 cards"
    );
  });

  // CR 100.2a: a constructed deck holds at least 60 cards and has no maximum.
  it("a Modern deck of 63 cards reads 63 / 60+ on its grid card", () => {
    const deck = aDeck({
      format: "modern",
      cards: [
        aDeckCard({ id: "forest", name: "Forest", quantity: 23 }),
        aDeckCard({ id: "bolt", name: "Lightning Bolt", quantity: 40 }),
      ],
    });

    renderWithIntl(
      <HomeDeckCard
        deck={deck}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />
    );

    expect(screen.getByTestId("deck-status")).toHaveTextContent(
      "63 / 60+ cards"
    );
  });

  // CR 903.3 gives a commander to the Commander variants only.
  it.each<[DeckFormat, string]>([
    ["modern", "Modern"],
    ["pauper", "Pauper"],
    ["commander", "No commander yet"],
    ["brawl", "No commander yet"],
    ["oathbreaker", "No commander yet"],
  ])(
    "under the name of a %s deck without a commander, says %s",
    (format, line) => {
      renderWithIntl(
        <HomeDeckCard
          deck={aDeck({ format })}
          onDelete={vi.fn()}
          onDuplicate={vi.fn()}
          deletingId={null}
          duplicatingId={null}
        />
      );

      expect(screen.getByTestId("deck-identity")).toHaveTextContent(line);
    }
  );

  it("uses French accessible labels for its mana symbols", () => {
    const deck = makeDeck({ commander: makeCard("cmd", "Atraxa", ["G"]) });

    renderWithIntl(
      <HomeDeckCard
        deck={deck}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />,
      { locale: "fr" }
    );

    expect(
      screen.getByRole("img", { name: "Symbole de mana Vert" })
    ).toBeDefined();
  });

  // The badge was the English literal "AI" under every locale.
  it("marks an AI-generated deck in French", () => {
    const deck: Deck = { ...makeDeck(), isAIGenerated: true };

    renderWithIntl(
      <HomeDeckCard
        deck={deck}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />,
      { locale: "fr" }
    );

    expect(screen.getByText("IA")).toBeInTheDocument();
    expect(screen.queryByText("AI")).not.toBeInTheDocument();
  });
});

/**
 * The deck card on `/decks` with no action in flight, and the two action
 * callbacks it was given.
 */
function renderDeckCard(deck: Deck = makeDeck()) {
  const onDelete = vi.fn();
  const onDuplicate = vi.fn();
  renderWithIntl(
    <HomeDeckCard
      deck={deck}
      onDelete={onDelete}
      onDuplicate={onDuplicate}
      deletingId={null}
      duplicatingId={null}
    />
  );
  return { onDelete, onDuplicate };
}

// I-77 11.2: the card shows the deck's declared target, so it is called
// "Target", never "Auto bracket"; a bracket set by hand keeps its own words (1.6).
describe("HomeDeckCard bracket tag", () => {
  function renderCard(deck: Deck, locale: "en" | "fr" = "en"): void {
    renderWithIntl(
      <HomeDeckCard
        deck={deck}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />,
      { locale }
    );
  }

  it('says "Target" of the target bracket to a screen reader', () => {
    renderCard(aDeck({ targetBracket: 3, manualBracket: null }));

    expect(bracketTag()).toHaveTextContent(/^Target B3$/);
    expect(screen.queryByText(/Auto bracket/)).toBeNull();
  });

  it('says "Cible" of the target bracket in French', () => {
    renderCard(aDeck({ targetBracket: 2, manualBracket: null }), "fr");

    expect(bracketTag()).toHaveTextContent(/^Cible B2$/);
  });

  it("keeps its own words for a bracket set by hand", () => {
    renderCard(aDeck({ targetBracket: 2, manualBracket: 4 }));

    expect(bracketTag()).toHaveTextContent(/^Manual bracket override B4 ⚙$/);
  });
});

// WCAG 4.1.2: a button nested in a link has no reliable role, and the link's
// name ran the deck name together with "Duplicate" and "Delete".
describe("HomeDeckCard actions beside its link", () => {
  it("the deck card's link contains no button, and its accessible name is the deck name", () => {
    renderDeckCard();

    const link = screen.getByRole("link", { name: "Test Deck" });
    expect(link).toHaveAccessibleName("Test Deck");
    expect(within(link).queryAllByRole("button")).toHaveLength(0);
  });

  // WCAG 2.5.8: a target is at least 24 by 24 CSS px. jsdom computes no
  // layout and loads no Tailwind, so this reads the size class: size-7 is
  // 28 px, around a 14 px icon.
  it("the Delete button is at least 24 px", () => {
    renderDeckCard();

    expect(
      screen.getByRole("button", { name: "Delete Test Deck" })
    ).toHaveClass("size-7");
  });

  // The callbacks here neither prevent the default nor stop propagation, so
  // only the markup keeps the click away from the link.
  it("a click on Delete does not navigate", () => {
    const deck = makeDeck();
    const { onDelete } = renderDeckCard(deck);
    const linkClick = vi.fn();
    screen
      .getByRole("link", { name: "Test Deck" })
      .addEventListener("click", linkClick);

    fireEvent.click(screen.getByRole("button", { name: "Delete Test Deck" }));

    expect(onDelete).toHaveBeenCalledWith(expect.anything(), deck.id);
    expect(linkClick).not.toHaveBeenCalled();
  });

  it("a click on Duplicate duplicates the deck without navigating", () => {
    const deck = makeDeck();
    const { onDuplicate } = renderDeckCard(deck);
    const linkClick = vi.fn();
    screen
      .getByRole("link", { name: "Test Deck" })
      .addEventListener("click", linkClick);

    fireEvent.click(
      screen.getByRole("button", { name: "Duplicate Test Deck" })
    );

    expect(onDuplicate).toHaveBeenCalledWith(expect.anything(), deck.id);
    expect(linkClick).not.toHaveBeenCalled();
  });

  it("the deck name links to the deck's builder", () => {
    const deck = makeDeck();
    renderDeckCard(deck);

    expect(screen.getByRole("link", { name: "Test Deck" })).toHaveAttribute(
      "href",
      `/builder/${deck.id}`
    );
  });
});

describe("HomeDeckCard commander art", () => {
  it("writes nothing over the art, so the illustration stays whole", () => {
    renderDeckCard(
      makeDeck({
        commander: {
          ...makeCard("cmd", "Atraxa", ["G"]),
          artCropUri: "https://cards.scryfall.io/art/front/d/0/atraxa.webp",
        },
      })
    );

    expect(screen.getByTestId("deck-art")).toBeEmptyDOMElement();
    expect(screen.getByTestId("deck-art")).not.toContainElement(
      screen.getByTestId("deck-identity")
    );
  });

  // Scryfall retires the art_crop JPEG on 2027-01-01; decks saved before then
  // still store it.
  it("paints a stored JPEG art crop from Scryfall's WebP art", () => {
    const commander: DeckCard = {
      ...makeCard("cmd", "Atraxa", ["G"]),
      artCropUri:
        "https://cards.scryfall.io/art_crop/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1599707796",
    };

    renderWithIntl(
      <HomeDeckCard
        deck={makeDeck({ commander })}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />
    );

    expect(screen.getByTestId("deck-art")).toHaveAttribute(
      "src",
      "https://cards.scryfall.io/art/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp?1599707796"
    );
  });

  // My Decks lists the whole library: a player with 100 decks must not
  // download 100 pictures to see the first four.
  it("waits for the card to come near the window before asking for its art", () => {
    renderDeckCard(
      makeDeck({
        commander: {
          ...makeCard("cmd", "Atraxa", ["G"]),
          artCropUri: "https://cards.scryfall.io/art/front/d/0/atraxa.webp",
        },
      })
    );

    expect(screen.getByTestId("deck-art")).toHaveAttribute("loading", "lazy");
  });
});

// Brackets are Commander's (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
describe("HomeDeckCard bracket tag", () => {
  it("shows a Commander deck's target", () => {
    renderDeckCard({ ...makeDeck(), targetBracket: 4 });

    expect(bracketTag()).toHaveTextContent(/^Target B4$/);
  });

  it.each<DeckFormat>(["modern", "brawl", "oathbreaker"])(
    "is not shown on a %s deck",
    (format) => {
      renderDeckCard({
        ...makeDeck(),
        format,
        targetBracket: 3,
        manualBracket: 4,
      });

      expect(screen.queryByText(/^B\d/)).toBeNull();
    }
  );
});

describe("HomeDeckCard builds (I-55 6.5)", () => {
  const show = (builds: Deck["builds"]) =>
    renderWithIntl(
      <HomeDeckCard
        deck={{ ...makeDeck(), builds }}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
        deletingId={null}
        duplicatingId={null}
      />
    );

  it("says how many builds there are, from the lowest estimate to the highest", () => {
    show({ count: 3, brackets: { lowest: 2, highest: 4 } });

    expect(
      screen.getByText("3 builds, estimated brackets 2 to 4")
    ).toBeVisible();
  });

  it("names one bracket when every build has the same", () => {
    show({ count: 2, brackets: { lowest: 3, highest: 3 } });

    expect(screen.getByText("2 builds, estimated bracket 3")).toBeVisible();
  });

  it("counts them alone in a format without brackets", () => {
    show({ count: 2, brackets: null });

    expect(screen.getByText("2 builds")).toBeVisible();
  });

  it("says nothing of builds on a deck with its main build only", () => {
    show(undefined);

    expect(screen.queryByText(/build/)).toBeNull();
  });
});
