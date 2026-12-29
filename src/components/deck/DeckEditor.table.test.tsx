/**
 * The Table view of the main deck (I-37 requirements 2.5 and 2.7): one line per
 * card under the deck's groups, column headings that sort, the copies and the
 * category changed in place, and the arrow keys between the controls.
 *
 * Sociable: the real editor, toolbar, sheet, filter, groups and stores, inside
 * a real `DndContext`; the fake deck API answers the saves. jsdom lays nothing
 * out: what sticks, scrolls and measures 44 px is `e2e/deck-table`'s and
 * `e2e/phone/deck-table.authed`'s.
 */
import { DndContext } from "@dnd-kit/core";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckRowPreferencesStore } from "@/lib/ui/deck-row-preferences";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { setScreenWidth } from "@/test/screen-width";
import { deckDisplaySheetCode } from "./DeckDisplaySheetSlot";
import { EditorUnderToolbar } from "./testing/editor-under-toolbar";
import { mainSelectionBarCode } from "./MainSelectionBarSlot";
import { deckFilterBarCode } from "./MainZoneToolbar";
import { deckTableViewCode } from "./DeckTableViewSlot";

setupMsw(
  ...deckApiHandlers(createInMemoryDeckApi()),
  // The rows' names in the player's language, which this file does not need.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  ),
  // An ownership badge asks which copies the player's other decks use.
  http.get("/api/collection/commitments", () =>
    HttpResponse.json({ printings: [] })
  )
);

/** A main deck card whose id and printing are its name. */
function row(name: string, overrides: Partial<DeckCard>): DeckCard {
  return aDeckCard({ id: name, scryfallId: name, name, ...overrides });
}

const FOREST = row("Forest", {
  category: "land",
  quantity: 8,
  typeLine: "Basic Land — Forest",
  manaCost: "",
  cmc: 0,
  price: null,
});

/** Eight Forests, two artifacts and two creatures: three groups. */
const CARDS: readonly DeckCard[] = [
  FOREST,
  row("Arcane Signet", {
    category: "artifact",
    manaCost: "{2}",
    cmc: 2,
    typeLine: "Artifact",
    price: 1,
  }),
  row("Sol Ring", {
    category: "artifact",
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Artifact",
    price: 1.5,
  }),
  row("Elvish Mystic", {
    category: "creature",
    manaCost: "{G}",
    cmc: 1,
    typeLine: "Creature — Elf Druid",
    price: 0.5,
  }),
  row("Llanowar Elves", {
    category: "creature",
    manaCost: "{G}",
    cmc: 1,
    typeLine: "Creature — Elf Druid",
    price: 0.25,
  }),
];

const onCardClick = vi.fn();

/** The open deck of the store, in the editor. */
function OpenDeck() {
  const deck = useDeckStore((state) =>
    state.activeDeckId ? state.decks[state.activeDeckId] : undefined
  );
  const removeCard = useDeckStore((state) => state.removeCard);
  return (
    <DndContext>
      {deck && (
        <EditorUnderToolbar
          deck={deck}
          onRemoveCard={(id) => void removeCard(id)}
          onCardClick={onCardClick}
        />
      )}
    </DndContext>
  );
}

interface EditorOptions {
  readonly deck?: Partial<Deck>;
  readonly locale?: TestLocale;
}

/** Opens a deck of {@link CARDS} in the editor, in the view the browser remembers. */
function openEditor({ deck = {}, locale = "en" }: EditorOptions = {}) {
  useDeckStore.setState({
    decks: { "deck-1": aDeck({ cards: [...CARDS], ...deck }) },
    activeDeckId: "deck-1",
  });
  return renderWithProviders(<OpenDeck />, { locale });
}

const table = () => within(screen.getByRole("table"));
const button = (name: string | RegExp): HTMLElement =>
  screen.getByRole("button", { name });
const press = (name: string | RegExp) => userEvent.click(button(name));

/** The heading of a column, by its words. */
const heading = (name: string): HTMLElement =>
  table().getByRole("columnheader", { name });
const sortBy = (name: string) =>
  userEvent.click(within(heading(name)).getByRole("button", { name }));

/** The cards on screen, group by group. */
function groups(): readonly (readonly string[])[] {
  return table()
    .getAllByRole("rowgroup")
    .slice(1)
    .map((group) =>
      [...group.querySelectorAll("[data-deck-card]")].map(
        (card) => card.getAttribute("data-deck-card") ?? ""
      )
    );
}

/** The card's line. */
const line = (name: string): HTMLElement =>
  table().getByRole("row", { name: new RegExp(`^${name}\\b`) });

/** What a line says under a column's heading. */
function cell(name: string, column: string): HTMLElement {
  const index = table().getAllByRole("columnheader").indexOf(heading(column));
  const found = line(name).children[index];
  if (!(found instanceof HTMLElement)) throw new Error(`no ${column} cell`);
  return found;
}

const categoryOf = (name: string): HTMLElement =>
  screen.getByRole("combobox", { name: `Change category for ${name}` });

/** The card as the store holds it. */
const stored = (name: string): DeckCard | undefined =>
  useDeckStore
    .getState()
    .decks["deck-1"]?.cards.find((card) => card.name === name);

/** The names of the cards the store holds in a zone. */
function inZone(zone: DeckZone): readonly string[] {
  return (useDeckStore.getState().decks["deck-1"]?.cards ?? [])
    .filter((card) => card.zone === zone)
    .map((card) => card.name);
}

/** A collection that holds these printings, by name, in these numbers. */
function ownCopies(copies: Readonly<Record<string, number>>): void {
  useCollectionStore.setState({
    collectionCards: Object.fromEntries(
      Object.entries(copies).map(([name, quantity]) => [
        name,
        {
          id: name,
          scryfallId: name,
          name,
          quantity,
          foil: false,
          condition: null,
          acquiredAt: null,
          price: null,
          imageUri: "",
          createdAt: new Date("2026-11-01T00:00:00Z"),
        },
      ])
    ),
  });
}

// The chunks are there, as once the page is idle; `DeckTableViewSlot.test` covers
// the wait for the view's own.
beforeAll(async () => {
  await deckTableViewCode.load();
  await deckDisplaySheetCode.load();
  await deckFilterBarCode.load();
  await mainSelectionBarCode.load();
});

beforeEach(() => {
  onCardClick.mockClear();
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "table" },
    true
  );
  useDeckRowPreferencesStore.setState(
    useDeckRowPreferencesStore.getInitialState(),
    true
  );
  useCollectionStore.setState(useCollectionStore.getInitialState(), true);
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the way to the table", () => {
  it("is beside the other views, and says which one is chosen", async () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor();

    await press("Table view");

    expect(button("Table view")).toHaveAttribute("aria-pressed", "true");
    expect(button("Grid view")).toHaveAttribute("aria-pressed", "false");
    expect(groups()).toHaveLength(3);
  });

  it("is in the phone's sheet too, where it keeps the table on that screen", async () => {
    setScreenWidth(390);
    useDeckViewPreferencesStore.setState({ viewMode: "list" });
    openEditor();
    await press("Layout");
    const sheet = within(await screen.findByRole("dialog"));

    await userEvent.click(sheet.getByRole("button", { name: "Table view" }));
    await userEvent.keyboard("{Escape}");

    expect(groups()).toHaveLength(3);
  });

  it("is lost on a narrow screen, which shows the list until it is chosen there", () => {
    setScreenWidth(700);
    openEditor();

    expect(screen.queryByRole("table")).toBeNull();
    expect(button("List view")).toHaveAttribute("aria-pressed", "true");
  });

  it("speaks French", () => {
    openEditor({ locale: "fr" });

    expect(button("Vue tableau")).toHaveAttribute("aria-pressed", "true");
    expect(heading("Coût de mana")).toBeInTheDocument();
    expect(heading("Exemplaires")).toBeInTheDocument();
  });
});

describe("the lines of the table", () => {
  it("name the table, its columns and each card", () => {
    openEditor();

    expect(
      screen.getByRole("table", { name: "The cards of the main deck" })
    ).toBeInTheDocument();
    expect(
      table()
        .getAllByRole("columnheader")
        .map((column) => column.textContent)
    ).toEqual([
      "Name",
      "Copies",
      "Mana cost",
      "CMC",
      "Type",
      "Category",
      "Price",
      "Actions",
    ]);
    expect(
      within(line("Sol Ring")).getByRole("rowheader", { name: "Sol Ring" })
    ).toBeInTheDocument();
  });

  it("say each card's copies, cost in words, mana value, type and price", () => {
    openEditor();

    expect(cell("Llanowar Elves", "Copies")).toHaveTextContent("1");
    expect(cell("Llanowar Elves", "Mana cost")).toHaveTextContent("Green");
    expect(cell("Llanowar Elves", "CMC")).toHaveTextContent("1");
    expect(cell("Llanowar Elves", "Type")).toHaveTextContent(
      "Creature — Elf Druid"
    );
    expect(cell("Llanowar Elves", "Price")).toHaveTextContent("USD 0.25");
    // A row saved without an amount names the currencies it lacks (I-96).
    expect(cell("Forest", "Price")).toHaveTextContent(/No USD\s*No EUR/);
    expect(categoryOf("Llanowar Elves")).toHaveValue("creature");
  });

  it("are under the deck's groups, whose heading folds them and keeps the count and the price", async () => {
    openEditor();
    expect(groups()).toEqual([
      ["Forest"],
      ["Elvish Mystic", "Llanowar Elves"],
      ["Sol Ring", "Arcane Signet"],
    ]);

    await press(/^Creatures ?2/);

    expect(button(/^Creatures ?2/)).toHaveAttribute("aria-expanded", "false");
    expect(button(/^Creatures ?2/)).toHaveTextContent("USD 0.75");
    expect(groups()).toEqual([["Forest"], [], ["Sol Ring", "Arcane Signet"]]);
  });

  it("follow the grouping by mana value", () => {
    useDeckStore.setState({ groupBy: "cmc" });
    openEditor();

    expect(groups()).toEqual([
      ["Forest"],
      ["Elvish Mystic", "Llanowar Elves", "Sol Ring"],
      ["Arcane Signet"],
    ]);
  });

  it("are only the cards the filter keeps, in groups that cannot fold", async () => {
    openEditor();
    await press("Find a card");

    await userEvent.type(screen.getByRole("searchbox"), "elv");
    expect(groups()).toEqual([["Elvish Mystic", "Llanowar Elves"]]);
    expect(screen.queryByRole("button", { name: /^Creatures/ })).toBeNull();
    expect(
      table().getByRole("rowheader", { name: /^Creatures ?2 of 2/ })
    ).toBeInTheDocument();

    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("warn of a banned card, one outside the commander's identity, and a Game Changer", () => {
    openEditor({
      deck: {
        commander: aDeckCard({ id: "giada", colorIdentity: ["W"] }),
        cards: [
          row("Fallen Angel", { category: "creature", colorIdentity: ["B"] }),
          row("Serra Angel", { category: "creature", colorIdentity: ["W"] }),
          row("Channel", { category: "ramp", isBanned: true }),
          row("Smothering Tithe", { category: "ramp", isGameChanger: true }),
        ],
      },
    });

    expect(line("Fallen Angel")).toHaveTextContent(
      "Outside commander color identity"
    );
    expect(line("Serra Angel")).not.toHaveTextContent("Outside commander");
    expect(line("Channel")).toHaveTextContent("Banned");
    expect(line("Serra Angel")).not.toHaveTextContent("Banned");
    expect(line("Smothering Tithe")).toHaveTextContent("Game Changer");
    expect(line("Serra Angel")).not.toHaveTextContent("Game Changer");
  });
});

describe("the headings of the table", () => {
  beforeEach(() => {
    useDeckStore.setState({ groupBy: "none" });
  });

  it("say what the deck is sorted by", () => {
    openEditor();

    expect(heading("CMC")).toHaveAttribute("aria-sort", "ascending");
    expect(heading("Name")).not.toHaveAttribute("aria-sort");
  });

  it("sort by their column, and the other way round at a second press", async () => {
    openEditor();

    await sortBy("Price");
    expect(heading("Price")).toHaveAttribute("aria-sort", "ascending");
    expect(heading("CMC")).not.toHaveAttribute("aria-sort");
    expect(groups()).toEqual([
      [
        "Forest",
        "Llanowar Elves",
        "Elvish Mystic",
        "Arcane Signet",
        "Sol Ring",
      ],
    ]);

    await sortBy("Price");
    expect(heading("Price")).toHaveAttribute("aria-sort", "descending");
    expect(groups()[0]?.[0]).toBe("Sol Ring");
  });

  it.each([
    ["Copies", "Forest"],
    ["Mana cost", "Forest"],
    ["Category", "Forest"],
  ])("sort by %s, which only the table has", async (column, last) => {
    openEditor();

    await sortBy(column);

    expect(heading(column)).toHaveAttribute("aria-sort", "ascending");
    expect(groups()[0]?.at(-1)).toBe(last);
  });

  it("share the toolbar's sort, which shows a column of the table while it is on", async () => {
    openEditor();
    // The column headings are buttons too, and only the toolbar's say whether they are pressed.
    const toolbarSort = (name: string) =>
      screen
        .queryAllByRole("button", { name })
        .find((sort) => sort.hasAttribute("aria-pressed")) ?? null;
    expect(toolbarSort("Copies")).toBeNull();

    await sortBy("Copies");
    expect(toolbarSort("Copies")).toHaveAttribute("aria-pressed", "true");
    expect(toolbarSort("Copies")).toHaveAccessibleDescription("(ascending)");
    expect(toolbarSort("CMC")).toHaveAttribute("aria-pressed", "false");
    expect(toolbarSort("CMC")).toHaveAccessibleDescription("");

    const byName = toolbarSort("Name");
    if (!byName) throw new Error("the toolbar sorts by no name");
    fireEvent.click(byName);
    expect(heading("Name")).toHaveAttribute("aria-sort", "ascending");
    expect(toolbarSort("Copies")).toBeNull();
  });
});

describe("the collection's column", () => {
  it("is there once the player has recorded a card, and sorts by the copies to buy", async () => {
    useDeckStore.setState({ groupBy: "none" });
    ownCopies({ "Sol Ring": 1, "Elvish Mystic": 1, "Llanowar Elves": 2 });
    openEditor();

    expect(cell("Sol Ring", "Collection")).toHaveTextContent("Owned");
    expect(cell("Arcane Signet", "Collection")).toHaveTextContent("Buy");
    expect(cell("Forest", "Collection")).toHaveTextContent(/^$/);

    await sortBy("Collection");
    expect(groups()[0]?.at(-1)).toBe("Arcane Signet");
  });

  it.each([
    ["the collection is empty", () => undefined],
    [
      "the player hides the badges",
      () => {
        ownCopies({ "Sol Ring": 1 });
        useDeckRowPreferencesStore.setState({ showCollectionBadges: false });
      },
    ],
  ])("is not there when %s", (_when, given) => {
    given();
    openEditor();

    expect(
      table().queryByRole("columnheader", { name: "Collection" })
    ).toBeNull();
  });
});

describe("a card changed in the table", () => {
  it("takes more or fewer copies, as in the list", async () => {
    openEditor();

    await press("Add a copy of Forest");
    expect(stored("Forest")?.quantity).toBe(9);
    expect(cell("Forest", "Copies")).toHaveTextContent("9");

    await press("Remove a copy of Forest");
    await press("Remove a copy of Forest");
    expect(stored("Forest")?.quantity).toBe(7);
  });

  it("stays at one copy when the format allows no other (CR 903.5b)", () => {
    openEditor();

    expect(
      screen.queryByRole("button", { name: "Add a copy of Sol Ring" })
    ).toBeNull();
    expect(cell("Sol Ring", "Copies")).toHaveTextContent("1");
  });

  it("takes another category, changes group, and comes back with one undo", async () => {
    openEditor();

    await userEvent.selectOptions(categoryOf("Sol Ring"), "creature");
    expect(stored("Sol Ring")?.category).toBe("creature");
    expect(groups()).toEqual([
      ["Forest"],
      ["Elvish Mystic", "Llanowar Elves", "Sol Ring"],
      ["Arcane Signet"],
    ]);

    await act(() => useDeckStore.getState().undo());
    expect(categoryOf("Sol Ring")).toHaveValue("artifact");
  });

  it("opens from its name", async () => {
    openEditor();

    await press("Sol Ring");

    expect(onCardClick).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sol Ring" })
    );
  });

  it.each([
    ["Move Sol Ring to Considering", "maybeboard"],
    ["Move Sol Ring to sideboard", "sideboard"],
  ] as const)("goes elsewhere: %s", async (action, zone) => {
    openEditor();

    await press(new RegExp(`^${action}$`, "i"));

    expect(inZone(zone)).toEqual(["Sol Ring"]);
  });

  it("leaves the deck", async () => {
    openEditor();

    await press("Remove Sol Ring");

    expect(inZone("main")).not.toContain("Sol Ring");
  });
});

describe("the keyboard in the table", () => {
  it("goes from control to control with the arrows", async () => {
    openEditor();
    act(() => button("Elvish Mystic").focus());

    await userEvent.keyboard("{ArrowDown}");
    expect(button("Llanowar Elves")).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    expect(categoryOf("Llanowar Elves")).toHaveFocus();
  });

  it("leaves the arrows alone with a modifier, or where the table ends", async () => {
    openEditor();
    act(() => button("Elvish Mystic").focus());

    for (const init of [
      { key: "ArrowDown", altKey: true },
      { key: "ArrowDown", ctrlKey: true },
      { key: "ArrowDown", metaKey: true },
      { key: "ArrowDown", shiftKey: true },
      { key: "ArrowLeft" },
    ]) {
      // `fireEvent` returns false for an event whose default was prevented.
      expect(fireEvent.keyDown(button("Elvish Mystic"), init)).toBe(true);
    }
    expect(button("Elvish Mystic")).toHaveFocus();
  });

  it("does not move the search results' own mark", () => {
    openEditor();
    const onWindowKey = vi.fn();
    window.addEventListener("keydown", onWindowKey);

    fireEvent.keyDown(button("Elvish Mystic"), { key: "ArrowDown" });
    expect(onWindowKey).not.toHaveBeenCalled();
    fireEvent.keyDown(button("Llanowar Elves"), { key: "z", ctrlKey: true });
    expect(onWindowKey).toHaveBeenCalledOnce();

    window.removeEventListener("keydown", onWindowKey);
  });

  it("characterization: leaves the arrows to the table's own box, which they scroll", () => {
    openEditor();
    const box = screen.getByRole("region", { name: "Table view" });
    act(() => box.focus());

    for (const key of ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"]) {
      expect(fireEvent.keyDown(box, { key })).toBe(true);
    }
    expect(box).toHaveFocus();
  });

  it("reaches the table's own box, which scrolls", () => {
    openEditor();

    expect(screen.getByRole("region", { name: "Table view" })).toHaveAttribute(
      "tabindex",
      "0"
    );
  });
});

describe("selecting cards in the table", () => {
  it("ticks them on their line, then moves them together", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");
    await press("Select Elvish Mystic");

    await press("→ Considering");

    expect(inZone("maybeboard")).toEqual(["Sol Ring", "Elvish Mystic"]);
  });

  it("ticks one with a Ctrl-click on its name, without opening it", () => {
    openEditor();

    fireEvent.click(button("Sol Ring"), { ctrlKey: true });

    expect(button("Select Sol Ring")).toHaveAttribute("aria-pressed", "true");
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it("ticks a range in the order the headings gave", async () => {
    useDeckStore.setState({ groupBy: "none" });
    openEditor();
    await sortBy("Copies");
    await press("Select several");
    await press("Select Llanowar Elves");

    fireEvent.click(button("Forest"), { shiftKey: true });

    expect(
      table()
        .getAllByRole("button", { name: /^Select /, pressed: true })
        .map((box) => box.getAttribute("aria-label"))
    ).toEqual(["Select Llanowar Elves", "Select Sol Ring", "Select Forest"]);
  });
});
