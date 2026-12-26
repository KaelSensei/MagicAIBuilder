/**
 * The table view of a deck (I-50 requirement 6.1), as a player reads it beside
 * a webcam: the commanders on top, the main deck by category with its counts,
 * a search by name, and a card shown whole when it is chosen.
 *
 * Sociable: the real catalogs, search rules, card images and dialog.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { tableDeckOf, type TableDeckRow } from "@/lib/deck/table-deck";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { TableDeckView } from "./TableDeckView";

const SOL_RING_IMAGE =
  "https://cards.scryfall.io/grid/front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f.webp";

/** One stored row: a main-deck artifact with one copy unless told otherwise. */
function aRow(
  name: string,
  overrides: Partial<TableDeckRow> = {}
): TableDeckRow {
  return {
    id: `row-${name}`,
    name,
    category: "artifact",
    quantity: 1,
    imageUri: "",
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const CARDS: readonly TableDeckRow[] = [
  aRow("Atraxa, Praetors' Voice", {
    category: "commander",
    isCommander: true,
    imageUri:
      "https://cards.scryfall.io/grid/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp",
  }),
  aRow("Lurrus of the Dream-Den", { category: "companion" }),
  aRow("Sol Ring", { imageUri: SOL_RING_IMAGE }),
  aRow("Arcane Signet"),
  aRow("Island", { category: "land", quantity: 30 }),
];

function renderTable(
  cards: readonly TableDeckRow[] = CARDS,
  locale: TestLocale = "en"
) {
  renderWithIntl(
    <TableDeckView
      deck={tableDeckOf({ name: "Superfriends", cards })}
      deckHref="/deck/deck-1"
    />,
    { locale }
  );
  return userEvent.setup();
}

/** The category headings on screen, each with its number of cards. */
function headings(): readonly (string | null)[] {
  return screen
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
}

describe("TableDeckView, the deck", () => {
  it("names the deck, counts its cards and leads back to its page", () => {
    renderTable();

    expect(
      screen.getByRole("heading", { level: 1, name: "Superfriends" })
    ).toBeInTheDocument();
    expect(screen.getByText("33 cards")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to the deck" })
    ).toHaveAttribute("href", "/deck/deck-1");
  });

  it("shows the commander and the companion on top, each under its role", () => {
    renderTable();

    const roles = [
      ["Atraxa, Praetors' Voice", "Commander"],
      ["Lurrus of the Dream-Den", "Companion"],
    ] as const;
    const [top] = screen.getAllByRole("list");
    const places = within(top).getAllByRole("listitem");

    expect(places).toHaveLength(roles.length);
    roles.forEach(([name, role], index) => {
      const place = within(places[index]);
      expect(place.getByRole("button", { name })).toBeInTheDocument();
      expect(place.getByText(role)).toBeInTheDocument();
    });
  });

  it("loads the command zone's images first, without waiting for the layout", () => {
    renderTable([
      ...CARDS.filter(({ name }) => !name.startsWith("Lurrus")),
      aRow("Lurrus of the Dream-Den", {
        category: "companion",
        imageUri:
          "https://cards.scryfall.io/grid/front/e/a/ea7e4c65-b4c4-4795-9475-3cba71c50ea5.webp",
      }),
    ]);

    const cards = screen.getAllByRole("img");
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card).toHaveAttribute("loading", "eager");
      expect(card).toHaveAttribute("fetchpriority", "high");
    }
  });

  it("lists the main deck by category with the copies of each counted", () => {
    renderTable();

    expect(headings()).toEqual(["Artifacts 2", "Lands 30"]);
    expect(
      screen.getByRole("button", { name: "30 Island" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Arcane Signet" })
    ).toBeInTheDocument();
  });

  it("reads in French", () => {
    renderTable(CARDS, "fr");

    expect(headings()).toEqual(["Artefacts 2", "Terrains 30"]);
    expect(
      screen.getByRole("searchbox", { name: "Chercher une carte par son nom" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Retour au deck" })
    ).toHaveAttribute("href", "/fr/deck/deck-1");
    expect(screen.getByText("Commandant")).toBeInTheDocument();
  });

  it("says that a deck without a card has none, and offers no search", () => {
    renderTable([]);

    expect(screen.getByText("No cards yet")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

describe("TableDeckView, the search", () => {
  it("keeps the cards whose name matches, says how many, and keeps the commander on top", async () => {
    const user = renderTable();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await user.type(screen.getByRole("searchbox"), "sol");

    expect(headings()).toEqual(["Artifacts 1"]);
    expect(screen.getByRole("status")).toHaveTextContent("1 card found");
    expect(
      screen.getByRole("button", { name: "Atraxa, Praetors' Voice" })
    ).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox"));

    expect(headings()).toEqual(["Artifacts 2", "Lands 30"]);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("counts the copies found, not the lines", async () => {
    const user = renderTable();

    await user.type(screen.getByRole("searchbox"), "isl");

    expect(screen.getByRole("status")).toHaveTextContent("30 cards found");
  });

  it("says so when no card of the main deck matches", async () => {
    const user = renderTable();

    await user.type(screen.getByRole("searchbox"), " Black Lotus ");

    expect(headings()).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "No card in the main deck matches “Black Lotus”."
    );
  });
});

describe("TableDeckView, a card shown whole", () => {
  it("opens the card by keyboard, closes it with Escape and gives focus back to its line", async () => {
    const user = renderTable();
    const line = screen.getByRole("button", { name: "Sol Ring" });
    line.focus();

    await user.keyboard("{Enter}");

    const dialog = screen.getByRole("dialog", { name: "Sol Ring" });
    expect(
      within(dialog).getByRole("img", { name: "Sol Ring" })
    ).toHaveAttribute("src", SOL_RING_IMAGE);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(line).toHaveFocus();
  });

  it("opens a commander from its image, and closes from the close button", async () => {
    const user = renderTable();
    const commander = screen.getByRole("button", {
      name: "Atraxa, Praetors' Voice",
    });

    await user.click(commander);
    const dialog = screen.getByRole("dialog", {
      name: "Atraxa, Praetors' Voice",
    });
    await user.click(within(dialog).getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(commander).toHaveFocus();
  });

  it("is a bottom sheet on a phone, with a close button a thumb can hit", async () => {
    const user = renderTable();

    await user.click(screen.getByRole("button", { name: "Sol Ring" }));

    const dialog = screen.getByRole("dialog", { name: "Sol Ring" });
    expect(dialog).toHaveClass("inset-x-0", "bottom-0", "w-full", "max-h-dvh");
    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11",
      "[@media(pointer:coarse)]:min-w-11"
    );
  });
});

describe("TableDeckView, read card by card", () => {
  /** Opens a card from the page, by the name of its button. */
  async function openCard(name: string, locale: TestLocale = "en") {
    const user = renderTable(CARDS, locale);
    const opener = screen.getByRole("button", { name });
    await user.click(opener);
    return { user, opener };
  }

  /** The card on screen: the name of the open dialog. */
  function shownCard() {
    return screen.getByRole("dialog");
  }

  it("goes from the commander through the deck and back with the two buttons", async () => {
    const { user } = await openCard("Atraxa, Praetors' Voice");
    const next = screen.getByRole("button", { name: "Next card" });

    await user.click(next);
    expect(shownCard()).toHaveAccessibleName("Lurrus of the Dream-Den");
    await user.click(next);
    expect(shownCard()).toHaveAccessibleName("Arcane Signet");
    await user.click(next);
    expect(shownCard()).toHaveAccessibleName("Sol Ring");

    await user.click(screen.getByRole("button", { name: "Previous card" }));
    expect(shownCard()).toHaveAccessibleName("Arcane Signet");
  });

  it("steps with the arrow keys and stops at both ends", async () => {
    const { user } = await openCard("Sol Ring");

    await user.keyboard("{ArrowRight}");
    expect(shownCard()).toHaveAccessibleName("Island");
    await user.keyboard("{ArrowRight}");
    expect(shownCard()).toHaveAccessibleName("Island");

    await user.keyboard("{ArrowLeft>4/}");
    expect(shownCard()).toHaveAccessibleName("Atraxa, Praetors' Voice");
    await user.keyboard("{ArrowLeft}");
    expect(shownCard()).toHaveAccessibleName("Atraxa, Praetors' Voice");
  });

  it("leaves the browser's own shortcuts on the arrow keys alone", async () => {
    const { user } = await openCard("Sol Ring");

    await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");
    await user.keyboard("{Meta>}{ArrowLeft}{/Meta}");
    await user.keyboard("{Control>}{ArrowLeft}{/Control}");
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");

    expect(shownCard()).toHaveAccessibleName("Sol Ring");
  });

  it("reads only the commanders and the cards found while a search is on", async () => {
    const user = renderTable();
    await user.type(screen.getByRole("searchbox"), "sol");
    await user.click(
      screen.getByRole("button", { name: "Atraxa, Praetors' Voice" })
    );

    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(shownCard()).toHaveAccessibleName("Sol Ring");
    await user.keyboard("{ArrowRight}");
    expect(shownCard()).toHaveAccessibleName("Sol Ring");
  });

  it("announces the card and its place in the sequence, in French too", async () => {
    const { user } = await openCard("Sol Ring", "fr");
    const place = within(shownCard()).getByRole("status");
    expect(place).toHaveTextContent("Sol Ring, 4 sur 5");

    await user.click(screen.getByRole("button", { name: "Carte suivante" }));
    expect(place).toHaveTextContent("Island, 5 sur 5");

    await user.click(screen.getByRole("button", { name: "Carte précédente" }));
    expect(place).toHaveTextContent("Sol Ring, 4 sur 5");
  });

  it("keeps the focus on the button, which says when it leads nowhere", async () => {
    const { user } = await openCard("Sol Ring");
    const next = screen.getByRole("button", { name: "Next card" });
    const previous = screen.getByRole("button", { name: "Previous card" });
    next.focus();
    expect(next).toHaveAttribute("aria-disabled", "false");

    await user.keyboard("{Enter}");

    expect(shownCard()).toHaveAccessibleName("Island");
    expect(next).toHaveFocus();
    expect(next).toHaveAttribute("aria-disabled", "true");
    expect(previous).toHaveAttribute("aria-disabled", "false");

    await user.keyboard("{Enter}");
    expect(shownCard()).toHaveAccessibleName("Island");
  });

  it("gives both buttons a height a thumb can hit", async () => {
    await openCard("Sol Ring");

    for (const name of ["Previous card", "Next card"]) {
      expect(screen.getByRole("button", { name })).toHaveClass(
        "[@media(pointer:coarse)]:min-h-11"
      );
    }
  });

  it("never leaves a card's image under the next name while the next image loads", async () => {
    const user = renderTable([
      aRow("Arcane Signet", { imageUri: SOL_RING_IMAGE }),
      aRow("Sol Ring", { imageUri: SOL_RING_IMAGE }),
    ]);
    await user.click(screen.getByRole("button", { name: "Arcane Signet" }));
    const image = screen.getByRole("img", { name: "Arcane Signet" });

    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("img", { name: "Sol Ring" })).toBeInTheDocument();
    expect(image).not.toBeInTheDocument();
  });
});
