/**
 * The Stacks view of the main deck (I-37 requirements 2.4 and 2.7): one column
 * per group, whose cards overlap so that each one's title band shows. The card
 * under the pointer or the focus stands over the others, and its actions are
 * the grid's, under the same names.
 *
 * Sociable: the real editor, toolbar, sheet, filter, groups and stores, inside
 * a real `DndContext`; the fake deck API answers the saves. jsdom lays nothing
 * out: that a raised card moves no other is measured by `e2e/deck-stacks`.
 */
import { DndContext } from "@dnd-kit/core";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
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
import { deckFilterBarCode } from "./MainZoneToolbar";
import { mainSelectionBarCode } from "./MainSelectionBarSlot";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";
import { stacksViewCode } from "./StacksViewSlot";

setupMsw(
  ...deckApiHandlers(createInMemoryDeckApi()),
  // The rows' names in the player's language, which this file does not need.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  )
);

/** A main deck card whose id is its name, with an image of its own. */
function row(name: string, overrides: Partial<DeckCard>): DeckCard {
  return aDeckCard({
    id: name,
    name,
    imageUri: `/images/${name}.webp`,
    ...overrides,
  });
}

/** Eight Forests, two artifacts and two creatures: three groups. */
const CARDS: readonly DeckCard[] = [
  row("Forest", { category: "land", quantity: 8 }),
  row("Arcane Signet", { category: "artifact", cmc: 2 }),
  row("Sol Ring", { category: "artifact", cmc: 1 }),
  row("Elvish Mystic", { category: "creature", cmc: 1, price: 0.5 }),
  row("Llanowar Elves", { category: "creature", cmc: 1, price: 0.25 }),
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

const button = (name: string | RegExp): HTMLElement =>
  screen.getByRole("button", { name });
const press = (name: string | RegExp) => userEvent.click(button(name));

/** The columns' cards, each as "copies name", column by column. */
function columns(): readonly (readonly string[])[] {
  return screen.getAllByRole("list").map((stack) =>
    within(stack)
      .getAllByRole("listitem")
      .map(
        (card) =>
          within(card).getAllByRole("button")[0]?.textContent?.trim() ?? ""
      )
  );
}

/** The card's place in its stack. */
function cardOf(name: string): HTMLElement {
  const card = button(`Actions for ${name}`).closest("li");
  if (!card) throw new Error(`${name} is in no stack`);
  return card;
}

/** The names of the images on the page, without their path. */
function images(): readonly string[] {
  return [...document.querySelectorAll("li img")].map((image) =>
    decodeURIComponent(image.getAttribute("src") ?? "").replace(
      /^.*\/images\/|\.webp$/g,
      ""
    )
  );
}

/** The names of the cards the store holds in a zone. */
function inZone(zone: DeckZone): readonly string[] {
  return (useDeckStore.getState().decks["deck-1"]?.cards ?? [])
    .filter((card) => card.zone === zone)
    .map((card) => card.name);
}

// The chunks are there, as once the page is idle; `StacksViewSlot.test` covers
// the wait for the view's own.
beforeAll(async () => {
  await stacksViewCode.load();
  await secondaryZoneCode.load();
  await deckDisplaySheetCode.load();
  await deckFilterBarCode.load();
  await mainSelectionBarCode.load();
});

beforeEach(() => {
  onCardClick.mockClear();
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "stacks" },
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the way to the stacks", () => {
  it("is beside the list and the grid, and says which one is chosen", async () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor();

    await press("Stacks view");

    expect(button("Stacks view")).toHaveAttribute("aria-pressed", "true");
    expect(button("Grid view")).toHaveAttribute("aria-pressed", "false");
    expect(columns()).toHaveLength(3);
    expect(screen.queryByRole("group", { name: "Cards per row" })).toBeNull();
  });

  it("is in the phone's sheet too, where it keeps the stacks on that screen", async () => {
    setScreenWidth(390);
    useDeckViewPreferencesStore.setState({ viewMode: "list" });
    openEditor();
    await press("Layout");
    const sheet = within(await screen.findByRole("dialog"));

    await userEvent.click(sheet.getByRole("button", { name: "Stacks view" }));

    expect(sheet.getByRole("button", { name: "Stacks view" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await userEvent.keyboard("{Escape}");
    expect(columns()).toHaveLength(3);
  });

  it("is lost on a narrow screen, which shows the list until it is chosen there", () => {
    setScreenWidth(1440);
    openEditor();
    expect(columns()).toHaveLength(3);

    act(() => setScreenWidth(700));

    expect(screen.queryByRole("list")).toBeNull();
    expect(button("Drag Sol Ring to reorder")).toBeInTheDocument();
    expect(button("List view")).toHaveAttribute("aria-pressed", "true");

    act(() => setScreenWidth(1440));
    expect(columns()).toHaveLength(3);
  });

  it("speaks French", () => {
    openEditor({ locale: "fr" });

    expect(button("Vue en piles")).toHaveAttribute("aria-pressed", "true");
  });
});

describe("the columns of the stacks", () => {
  it("hold one group each, sorted as the list is, with the copies of each card", () => {
    openEditor();

    expect(columns()).toEqual([
      ["8 Forest"],
      ["1 Elvish Mystic", "1 Llanowar Elves"],
      ["1 Sol Ring", "1 Arcane Signet"],
    ]);
  });

  it("follow the grouping by mana value", () => {
    useDeckStore.setState({ groupBy: "cmc" });
    openEditor();

    expect(columns()).toEqual([
      ["8 Forest"],
      ["1 Elvish Mystic", "1 Llanowar Elves", "1 Sol Ring"],
      ["1 Arcane Signet"],
    ]);
  });

  it("fold from their heading, which keeps the count and the price", async () => {
    openEditor();

    await press(/^Creatures ?2/);

    expect(button(/^Creatures ?2/)).toHaveAttribute("aria-expanded", "false");
    expect(button(/^Creatures ?2/)).toHaveTextContent("USD 0.75");
    expect(columns()).toEqual([
      ["8 Forest"],
      ["1 Sol Ring", "1 Arcane Signet"],
    ]);
  });

  it("show only the cards the filter keeps", async () => {
    openEditor();
    await press("Find a card");

    await userEvent.type(screen.getByRole("searchbox"), "elv");

    expect(columns()).toEqual([["1 Elvish Mystic", "1 Llanowar Elves"]]);
  });

  it("leave the command zone and the side zones as the list shows them", async () => {
    openEditor({
      deck: {
        commander: aDeckCard({ id: "omnath", name: "Omnath" }),
        companion: aDeckCard({ id: "jegantha", name: "Jegantha" }),
        cards: [
          ...CARDS,
          row("Negate", { zone: "sideboard", category: "instant" }),
        ],
      },
    });
    // The grid shows the companion's image in the main zone; the list names it above.
    expect(screen.getByText("Jegantha")).toBeInTheDocument();

    await press(/^Sideboard/);

    expect(button("Remove Negate")).toBeInTheDocument();
    expect(document.querySelector("img[src*='Negate']")).toBeNull();
  });
});

describe("the images of the stacks", () => {
  it("are those of the cards no other covers", () => {
    openEditor();

    expect(images()).toEqual(["Forest", "Llanowar Elves", "Arcane Signet"]);
  });

  it("come with the card the pointer raises, and go with it", async () => {
    openEditor();

    await userEvent.hover(cardOf("Sol Ring"));
    expect(images()).toContain("Sol Ring");

    await userEvent.unhover(cardOf("Sol Ring"));
    expect(images()).not.toContain("Sol Ring");
  });

  it("come with the card the keyboard reaches", () => {
    openEditor();

    act(() => button("1 Sol Ring").focus());

    expect(images()).toContain("Sol Ring");
  });

  it("leave the card's name when one is missing or does not load", () => {
    openEditor({
      deck: {
        cards: [
          row("Sol Ring", { category: "artifact", imageUri: "" }),
          row("Forest", { category: "land" }),
        ],
      },
    });
    const broken = document.querySelector("li img");
    if (!broken) throw new Error("Forest shows no image");

    fireEvent.error(broken);

    expect(images()).toEqual([]);
    expect(columns()).toEqual([["1 Forest"], ["1 Sol Ring"]]);
  });
});

describe("a card of the stacks", () => {
  it("opens from its title", async () => {
    openEditor();

    await press("1 Sol Ring");

    expect(onCardClick).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Sol Ring" })
    );
  });

  it.each([
    ["Move Sol Ring to Considering", "maybeboard"],
    ["Move Sol Ring to sideboard", "sideboard"],
  ] as const)("goes elsewhere from its actions: %s", async (action, zone) => {
    openEditor();
    await press("Actions for Sol Ring");

    await press(new RegExp(`^${action}$`, "i"));

    expect(inZone(zone)).toEqual(["Sol Ring"]);
  });

  it("leaves the deck from its actions", async () => {
    openEditor();
    await press("Actions for Sol Ring");

    await press("Remove Sol Ring");

    expect(inZone("main")).not.toContain("Sol Ring");
  });

  // I-64 requirement 4.5: two icons named their zone in a hover title only.
  it("writes the zone on each of its moves", async () => {
    openEditor();
    await press("Actions for Sol Ring");

    expect(button("Move Sol Ring to Considering")).toHaveTextContent(
      "Considering"
    );
    expect(button("Move Sol Ring to Sideboard")).toHaveTextContent("Sideboard");
  });

  it("takes another category from its actions, and changes column", async () => {
    openEditor();
    await press("Actions for Sol Ring");

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Change category for Sol Ring" }),
      "creature"
    );

    expect(columns()).toEqual([
      ["8 Forest"],
      ["1 Elvish Mystic", "1 Llanowar Elves", "1 Sol Ring"],
      ["1 Arcane Signet"],
    ]);
  });

  it("has a grip that drags it to another zone or column", () => {
    openEditor();

    expect(button("Drag Sol Ring to another zone")).toHaveAttribute(
      "aria-roledescription",
      "draggable"
    );
  });

  it("is worked from the keyboard, and Escape gives the focus back to its button", async () => {
    openEditor();
    act(() => button("Actions for Sol Ring").focus());

    await userEvent.keyboard("{Enter}{Tab}");
    expect(button("Actions for Sol Ring")).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    expect(cardOf("Sol Ring")).toContainElement(button("Remove Sol Ring"));
    expect(cardOf("Sol Ring").contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");

    expect(button("Actions for Sol Ring")).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: "Remove Sol Ring" })
    ).toBeNull();
  });

  it("closes its actions at a press elsewhere, or when another card's open", async () => {
    openEditor();
    await press("Actions for Sol Ring");
    await press("Actions for Forest");
    expect(
      screen.queryByRole("button", { name: "Remove Sol Ring" })
    ).toBeNull();
    expect(button("Remove Forest")).toBeInTheDocument();

    await userEvent.click(document.body);

    expect(screen.queryByRole("button", { name: "Remove Forest" })).toBeNull();
  });

  it("says that it is outside the commander's identity, or banned, on its title band", () => {
    openEditor({
      deck: {
        commander: aDeckCard({ id: "giada", colorIdentity: ["W"] }),
        cards: [
          row("Fallen Angel", { category: "creature", colorIdentity: ["B"] }),
          row("Serra Angel", { category: "creature", colorIdentity: ["W"] }),
          row("Channel", { category: "ramp", isBanned: true }),
        ],
      },
    });

    expect(cardOf("Fallen Angel")).toHaveTextContent(
      "Outside commander color identity"
    );
    expect(cardOf("Serra Angel")).not.toHaveTextContent("Outside commander");
    expect(cardOf("Channel")).toHaveTextContent("Banned");
    expect(cardOf("Serra Angel")).not.toHaveTextContent("Banned");
  });
});

describe("selecting cards in the stacks", () => {
  /** The names of the ticked cards, in reading order. */
  const ticked = (): readonly string[] =>
    screen
      .queryAllByRole("button", { name: /^Select /, pressed: true })
      .map((box) => box.getAttribute("aria-label") ?? "")
      .filter((label) => label !== "")
      .map((label) => label.replace("Select ", ""));

  it("ticks them from their title bands, then moves them together", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");
    await press("Select Elvish Mystic");
    expect(ticked()).toEqual(["Elvish Mystic", "Sol Ring"]);

    await press("→ Considering");

    expect(inZone("maybeboard")).toEqual(["Sol Ring", "Elvish Mystic"]);
  });

  it("ticks one with a Ctrl-click on its title, without opening it", () => {
    openEditor();

    fireEvent.click(button("1 Sol Ring"), { ctrlKey: true });

    expect(ticked()).toEqual(["Sol Ring"]);
    expect(onCardClick).not.toHaveBeenCalled();
  });

  it("keeps a card's actions while the player selects", async () => {
    openEditor();
    await press("Select several");

    await press("Actions for Sol Ring");

    expect(button("Remove Sol Ring")).toBeInTheDocument();
    expect(ticked()).toEqual([]);
  });
});
