import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import { apiDeckToStoreDeck } from "@/lib/deck/store-factories";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { renderWithIntl } from "@/test/render-with-intl";
import { DeckListTable } from "./DeckListTable";

vi.mock(
  import("@/i18n/navigation"),
  () => import("@/test/i18n-navigation-stub")
);

function makeCommander(colorIdentity: readonly string[]): DeckCard {
  return {
    id: "cmd",
    name: "Atraxa",
    manaCost: "",
    cmc: 4,
    typeLine: "Legendary Creature",
    oracleText: "",
    colorIdentity: [...colorIdentity],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "commander",
    quantity: 1,
    zone: "main",
  };
}

function makeDeck(colorIdentity: readonly string[]): Deck {
  return {
    id: "deck-1",
    name: "Test Deck",
    commander: makeCommander(colorIdentity),
    partner: null,
    companion: null,
    pairingType: "none",
    cards: [],
    maybeboard: [],
    format: "commander",
    cardRowCount: 1,
    targetBracket: 3,
    manualBracket: null,
    budget: null,
    description: "",
    tags: [],
    shareToken: null,
    shareEnabled: false,
    isPublic: false,
    isAIGenerated: false,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-02T00:00:00Z"),
  };
}

// The table built "{color} mana symbol" from its own English color table,
// while the grid view of the same decks already used the catalog.
describe("DeckListTable mana symbols", () => {
  it("names each symbol in French", () => {
    renderWithIntl(
      <DeckListTable
        decks={[makeDeck(["G", "U"])]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />,
      { locale: "fr" }
    );

    expect(
      screen.getByRole("img", { name: "Symbole de mana Vert" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Symbole de mana Bleu" })
    ).toBeInTheDocument();
  });

  it("names a colorless identity in English", () => {
    renderWithIntl(
      <DeckListTable
        decks={[makeDeck([])]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />,
      { locale: "en" }
    );

    expect(
      screen.getByRole("img", { name: "Colorless mana symbol" })
    ).toBeInTheDocument();
  });
});

// I-77 11.2: the row shows the deck's declared target, so it is called
// "Target", never "Auto bracket"; a bracket set by hand keeps its own words (1.6).
describe("DeckListTable bracket tag", () => {
  /** The row's "B3" tag, with the words a screen reader hears before it. */
  const bracketTag = (): HTMLElement => screen.getByText(/^B\d( ⚙)?$/);

  function renderRow(deck: Deck, locale: TestLocale = "en"): void {
    renderWithProviders(
      <DeckListTable
        decks={[deck]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />,
      { locale }
    );
  }

  it("says \"Target\" of the target bracket to a screen reader", () => {
    renderRow({ ...makeDeck(["U"]), targetBracket: 3, manualBracket: null });

    expect(bracketTag()).toHaveTextContent(/^Target B3$/);
    expect(screen.queryByText(/Auto bracket/)).toBeNull();
  });

  it("says \"Cible\" of the target bracket in French", () => {
    renderRow(
      { ...makeDeck(["U"]), targetBracket: 2, manualBracket: null },
      "fr"
    );

    expect(bracketTag()).toHaveTextContent(/^Cible B2$/);
  });

  it("keeps its own words for a bracket set by hand", () => {
    renderRow({ ...makeDeck(["U"]), targetBracket: 2, manualBracket: 4 });

    expect(bracketTag()).toHaveTextContent(/^Manual bracket override B4 ⚙$/);
  });
});

describe("DeckListTable commander line", () => {
  // CR 903.3 gives a commander to the Commander variants only.
  it.each<[DeckFormat, string]>([
    ["modern", "Test Deck Modern"],
    ["pauper", "Test Deck Pauper"],
    ["commander", "Test Deck No commander yet"],
    ["brawl", "Test Deck No commander yet"],
    ["oathbreaker", "Test Deck No commander yet"],
  ])("names a %s deck without a commander %s", (format, name) => {
    renderWithProviders(
      <DeckListTable
        decks={[{ ...makeDeck([]), format, commander: null }]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />
    );

    expect(screen.getByRole("link", { name })).toBeInTheDocument();
  });
});

describe("DeckListTable card count", () => {
  // CR 100.2a: a constructed deck holds at least 60 cards, not Commander's 100.
  it("counts a Standard deck of 60 cards out of 60", () => {
    renderWithProviders(
      <DeckListTable
        decks={[
          {
            ...makeDeck([]),
            format: "standard",
            commander: null,
            cardRowCount: 60,
            cardCopyCount: 60,
          },
        ]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />
    );

    expect(
      screen.getByRole("cell", { name: "60 / 60+ (complete)" })
    ).toBeInTheDocument();
  });

  it("counts a Commander deck out of 100", () => {
    renderWithProviders(
      <DeckListTable
        decks={[{ ...makeDeck(["U"]), cardRowCount: 100, cardCopyCount: 100 }]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />
    );

    expect(
      screen.getByRole("cell", { name: "100 / 100 (complete)" })
    ).toBeInTheDocument();
  });
});

// The list showed the deck's DeckCard rows: a 100-card deck whose 30 Forests
// are one row read as 71 cards, "29 cards short". It now shows the copies the
// editor counts (CR 903.5a: the commander counts toward the 100).
describe("DeckListTable card copies", () => {
  function renderDeckList(deck: Deck): void {
    renderWithProviders(
      <DeckListTable
        decks={[deck]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />
    );
  }

  it("shows a listed deck whose 30 Forests are one row as 100 cards", () => {
    const listed = apiDeckToStoreDeck({
      ...emptyApiDeck("deck-1", "Talrand Spells"),
      cards: [
        {
          ...aDeckCard({ id: "row-talrand", name: "Talrand, Sky Summoner", category: "commander" }),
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

    renderDeckList(listed);

    expect(
      screen.getByRole("cell", { name: "100 / 100 (complete)" })
    ).toBeInTheDocument();
  });

  it("shows a loaded deck's copies, not its rows", () => {
    const loaded = aDeck({
      commander: aDeckCard({ id: "talrand", name: "Talrand, Sky Summoner" }),
      cards: [
        aDeckCard({ id: "forest", name: "Forest", quantity: 30 }),
        ...Array.from({ length: 69 }, (_, index) => aDeckCard({ id: `spell-${index}` })),
        aDeckCard({ id: "negate", zone: "sideboard", quantity: 3 }),
      ],
      cardRowCount: 72,
    });

    renderDeckList(loaded);

    expect(
      screen.getByRole("cell", { name: "100 / 100 (complete)" })
    ).toBeInTheDocument();
  });
});

// A finished deck looked the same as an unfinished one in the list: the count
// now says, in words, whether the deck meets its size rule (CR 903.5a, 100.2a).
describe("DeckListTable deck size state", () => {
  function renderDeckList(deck: Deck, locale: TestLocale = "en"): void {
    renderWithProviders(
      <DeckListTable
        decks={[deck]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />,
      { locale }
    );
  }

  /**
   * A Commander deck led by `commanderName`, as the listing sends it: its
   * command zone, more rows than that, and `cardCopyCount` cards.
   */
  function commanderDeck(
    cardCopyCount: number,
    commanderName = "Talrand, Sky Summoner"
  ): Deck {
    return aDeck({
      commander: aDeckCard({ name: commanderName }),
      cardRowCount: 2,
      cardCopyCount,
    });
  }

  it("announces a 100-card Commander deck in the deck list as complete", () => {
    renderDeckList(commanderDeck(100));

    expect(
      screen.getByRole("cell", { name: "100 / 100 (complete)" })
    ).toBeInTheDocument();
    expect(screen.getByText("100 / 100")).toHaveClass("text-[var(--tone-success)]");
  });

  it("announces a 97-card Commander deck as 3 cards short, without the complete colour", () => {
    renderDeckList(commanderDeck(97));

    expect(
      screen.getByRole("cell", { name: "97 / 100 (3 cards short)" })
    ).toBeInTheDocument();
    expect(screen.getByText("97 / 100")).not.toHaveClass("text-[var(--tone-success)]");
  });

  it("announces a 99-card Commander deck as 1 card short", () => {
    renderDeckList(commanderDeck(99));

    expect(
      screen.getByRole("cell", { name: "99 / 100 (1 card short)" })
    ).toBeInTheDocument();
  });

  it("announces a 102-card Commander deck as 2 cards over, without the complete colour", () => {
    renderDeckList(commanderDeck(102));

    expect(
      screen.getByRole("cell", { name: "102 / 100 (2 cards over)" })
    ).toBeInTheDocument();
    expect(screen.getByText("102 / 100")).not.toHaveClass("text-[var(--tone-success)]");
  });

  // CR 903.5e: Whtz, the Bibliophile lifts the deck's maximum, so a deck of
  // more than 100 cards under it is complete, never over.
  it("announces a 120-card Whtz deck as complete", () => {
    renderDeckList(commanderDeck(120, "Whtz, the Bibliophile"));

    expect(
      screen.getByRole("cell", { name: "120 (complete)" })
    ).toBeInTheDocument();
  });

  it("announces how many cards a deck lacks in French", () => {
    renderDeckList(commanderDeck(98), "fr");

    expect(
      screen.getByRole("cell", { name: "98 / 100 (2 cartes manquantes)" })
    ).toBeInTheDocument();
  });
});

// I-04 slice 15 (WCAG 2.2 SC 2.4.7, https://www.w3.org/TR/WCAG22/#focus-visible,
// read 2026-11-29): the list row hid Duplicate and Delete until a pointer
// hovered it, so a keyboard user tabbed onto two invisible buttons and a touch
// screen, which cannot hover, never showed them. The grid card's rule (#1633)
// now holds in both views. jsdom computes no stylesheet, so the Tailwind classes
// are the rule here; `e2e/deck-list.authed.spec.ts` measures the opacity.
describe("DeckListTable row actions", () => {
  function renderRow(handlers: {
    readonly onDelete?: () => void;
    readonly onDuplicate?: () => void;
  } = {}): void {
    renderWithProviders(
      <DeckListTable
        decks={[makeDeck(["U"])]}
        deletingId={null}
        duplicatingId={null}
        onDelete={handlers.onDelete ?? vi.fn()}
        onDuplicate={handlers.onDuplicate ?? vi.fn()}
      />
    );
  }

  function rowActions(): readonly HTMLElement[] {
    return [
      screen.getByRole("button", { name: "Duplicate Test Deck" }),
      screen.getByRole("button", { name: "Delete Test Deck" }),
    ];
  }

  /**
   * The class lists, from `control` up to its row, whose unconditional
   * `opacity-0` hides it on every device, pointer or touch, focused or not.
   */
  function hiddenOnEveryDevice(control: HTMLElement): readonly string[] {
    const row = control.closest("tr");
    const hidden: string[] = [];
    for (let node: Element | null = control; node !== null && node !== row; node = node.parentElement) {
      if (node.classList.contains("opacity-0")) hidden.push(node.className);
    }
    return hidden;
  }

  it("shows Duplicate and Delete on a touch screen, which cannot hover", () => {
    renderRow();

    for (const action of rowActions()) {
      expect(hiddenOnEveryDevice(action)).toEqual([]);
    }
  });

  it("shows Duplicate and Delete while the row holds keyboard focus or a pointer, on a device that can hover", () => {
    renderRow();

    expect(screen.getByRole("row", { name: /Test Deck/ })).toHaveClass("group");
    for (const action of rowActions()) {
      expect(action).toHaveClass(
        "[@media(hover:hover)]:group-focus-within:opacity-100",
        "[@media(hover:hover)]:group-hover:opacity-100"
      );
    }
  });

  it("characterization: Duplicate and Delete call back with the row's deck id", async () => {
    const onDuplicate = vi.fn();
    const onDelete = vi.fn();
    renderRow({ onDuplicate, onDelete });

    await userEvent.click(screen.getByRole("button", { name: "Duplicate Test Deck" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete Test Deck" }));

    expect(onDuplicate).toHaveBeenCalledWith(expect.anything(), "deck-1");
    expect(onDelete).toHaveBeenCalledWith(expect.anything(), "deck-1");
  });
});

// I-117 requirement 4.1: below `sm` each row is a stacked card, the deck's
// name first and each figure on a line labelled with its column's heading;
// from `sm` up the table keeps its table layout and semantics.
describe("DeckListTable row of a deck without brackets", () => {
  it("holds a dash in the bracket column of a Modern deck", () => {
    renderWithProviders(
      <DeckListTable
        decks={[
          { ...makeDeck(["U"]), format: "modern", targetBracket: 3 },
        ]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />
    );

    const bracketCell = screen
      .getAllByRole("cell")
      .find((cell) => cell.getAttribute("data-label") === "Bracket");
    expect(bracketCell).toHaveTextContent(/^—$/);
  });
});

describe("DeckListTable on a phone (I-117 4.1)", () => {
  function renderTable(): void {
    renderWithProviders(
      <DeckListTable
        decks={[makeDeck(["U"])]}
        deletingId={null}
        duplicatingId={null}
        onDelete={vi.fn()}
        onDuplicate={vi.fn()}
      />
    );
  }

  it("stacks each row as a card below sm and lays it out as a table row from sm", () => {
    renderTable();

    const row = screen.getByRole("row", { name: /Test Deck/ });
    expect(row).toHaveClass("grid", "sm:table-row");
    expect(row.closest("table")).toHaveClass("block", "sm:table");
    expect(screen.getAllByRole("rowgroup")[0]).toHaveClass("hidden", "sm:table-header-group");
  });

  it("labels each figure with its column heading below sm", () => {
    renderTable();

    const labels = screen
      .getAllByRole("cell")
      .map((cell) => cell.getAttribute("data-label"));
    expect(labels).toEqual([null, "Colors", "Bracket", "Cards", "Updated", null]);
    expect(screen.getByRole("cell", { name: /100/ })).toHaveClass(
      "max-sm:before:content-[attr(data-label)]"
    );
  });

  it("gives Duplicate and Delete 44 px targets on a coarse pointer", () => {
    renderTable();

    for (const name of ["Duplicate Test Deck", "Delete Test Deck"]) {
      expect(screen.getByRole("button", { name })).toHaveClass(
        "[@media(pointer:coarse)]:min-h-11",
        "[@media(pointer:coarse)]:min-w-11"
      );
    }
  });
});
