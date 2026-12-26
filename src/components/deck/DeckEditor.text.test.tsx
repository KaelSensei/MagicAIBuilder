/**
 * The Text view of the deck (I-37 requirement 2.6): names in columns, grouped as
 * the other views are, to read, copy and print. It edits nothing.
 *
 * Sociable: the real editor, toolbar, sheet, filter, groups and stores; the fake
 * deck API answers the saves, and the browser's clipboard and print dialog are
 * the only doubles. jsdom applies no print style: `e2e/deck-text` checks that
 * the printed page holds the text alone.
 */
import { DndContext } from "@dnd-kit/core";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckTextPreferencesStore } from "@/lib/ui/deck-text-preferences";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { setScreenWidth } from "@/test/screen-width";
import { deckDisplaySheetCode } from "./DeckDisplaySheetSlot";
import { EditorUnderToolbar } from "./testing/editor-under-toolbar";
import { mainSelectionBarCode } from "./MainSelectionBarSlot";
import { deckFilterBarCode } from "./MainZoneToolbar";
import { textViewCode } from "./TextViewSlot";

const server = setupMsw(
  // The names in the player's language: none, unless a test gives one.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  )
);

function row(name: string, overrides: Partial<DeckCard>): DeckCard {
  return aDeckCard({
    id: name,
    name,
    price: null,
    manaCost: "",
    imageUri: "/images/card.webp",
    ...overrides,
  });
}

/** Omnath and eleven cards in three groups, and three in the Sideboard. */
const DECK = aDeck({
  name: "Elves & Friends",
  commander: row("Omnath", { manaCost: "{1}{G}", category: "commander" }),
  cards: [
    row("Forest", { category: "land", quantity: 8, price: 0.1 }),
    row("Sol Ring", { category: "artifact", cmc: 1, manaCost: "{1}" }),
    row("Elvish Mystic", {
      category: "creature",
      cmc: 1,
      manaCost: "{G}",
      price: 0.5,
    }),
    row("Kitchen Finks", {
      category: "creature",
      cmc: 3,
      manaCost: "{1}{G/W}{G/W}",
      price: 0.25,
    }),
    row("Negate", { zone: "sideboard", category: "instant", quantity: 3 }),
  ],
});

const writeText = vi.fn<(text: string) => Promise<void>>();

function openEditor(deck: Partial<Deck> = {}, locale: TestLocale = "en") {
  return renderWithProviders(
    <DndContext>
      <EditorUnderToolbar deck={{ ...DECK, ...deck }} onRemoveCard={vi.fn()} />
    </DndContext>,
    { locale }
  );
}

const button = (name: string | RegExp): HTMLElement =>
  screen.getByRole("button", { name });
const press = (name: string | RegExp) => userEvent.click(button(name));
const view = (name = "Text view"): HTMLElement =>
  screen.getByRole("region", { name });

/** An element's words, each space a plain one: a price has one that does not break. */
const words = (element: Element): string =>
  (element.textContent ?? "").replaceAll(/\s+/g, " ").trim();

/** Each heading of the view, and the lines of the list under it. */
function outline(name?: string): readonly (readonly string[])[] {
  return within(view(name))
    .getAllByRole("heading")
    .map((heading) => {
      const lines =
        heading.parentElement?.querySelectorAll<HTMLElement>("ul > li") ?? [];
      return [heading, ...lines].map(words);
    });
}

/** The page the printer gets, which the screen never shows. */
function printedPage(): HTMLElement {
  const page = document.querySelector<HTMLElement>("body > [data-deck-print]");
  if (!page) throw new Error("the document holds no printed page");
  return page;
}

/** The text the last press on Copy put in the clipboard. */
const copied = (): string => writeText.mock.lastCall?.[0] ?? "";

beforeAll(async () => {
  await textViewCode.load();
  await deckDisplaySheetCode.load();
  await deckFilterBarCode.load();
  await mainSelectionBarCode.load();
});

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "text" },
    true
  );
  useDeckTextPreferencesStore.setState(
    useDeckTextPreferencesStore.getInitialState(),
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the way to the text", () => {
  it("is beside the other views, and says that it is chosen", async () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor();

    await press("Text view");

    expect(button("Text view")).toHaveAttribute("aria-pressed", "true");
    expect(button("Grid view")).toHaveAttribute("aria-pressed", "false");
    expect(view()).toHaveTextContent("Sol Ring");
  });

  it("is in the phone's sheet too, and stays on that screen", async () => {
    setScreenWidth(360);
    useDeckViewPreferencesStore.setState({ viewMode: "list" });
    openEditor();
    await press("Layout");
    const sheet = within(await screen.findByRole("dialog"));

    await userEvent.click(sheet.getByRole("button", { name: "Text view" }));
    await userEvent.keyboard("{Escape}");

    expect(view()).toHaveTextContent("Sol Ring");
  });
});

describe("the text of the deck", () => {
  it("lists every card under a heading, from the commander to the Sideboard", () => {
    openEditor();

    expect(outline()).toEqual([
      ["Commander 1", "1 Omnath"],
      ["Lands 8", "8 Forest"],
      ["Creatures 2", "1 Elvish Mystic", "1 Kitchen Finks"],
      ["Artifacts 1", "1 Sol Ring"],
      ["Sideboard 3", "3 Negate"],
    ]);
    expect(within(view()).getByText("12 cards")).toBeInTheDocument();
  });

  it("follows the grouping and the sort of the toolbar", () => {
    useDeckStore.setState({
      groupBy: "none",
      sortField: "name",
      sortDirection: "desc",
    });
    openEditor();

    expect(outline()[1]).toEqual([
      "All Cards 11",
      "1 Sol Ring",
      "1 Kitchen Finks",
      "8 Forest",
      "1 Elvish Mystic",
    ]);
  });

  it("folds a group from its heading, which keeps its count", async () => {
    openEditor();

    await press(/^Creatures ?2/);

    expect(button(/^Creatures ?2/)).toHaveAttribute("aria-expanded", "false");
    expect(outline()[2]).toEqual(["Creatures 2"]);
  });

  it("shows the mana costs once asked, in words for a screen reader", async () => {
    openEditor();
    expect(view()).not.toHaveTextContent("White");

    await press("Show mana costs");

    expect(button("Show mana costs")).toHaveAttribute("aria-pressed", "true");
    expect(outline()[2]).toEqual([
      "Creatures 2",
      "1 Elvish Mystic Green",
      "1 Kitchen Finks 1, Green or White, Green or White",
    ]);
  });

  it.each([
    ["{2}{U/P}", "2, Blue or 2 life"],
    ["{X}{2/R}{C}", "X, 2 or Red, Colorless"],
    ["{S}", "Snow"],
    ["{0}", "0"],
  ])("reads %s as %s", (manaCost, words) => {
    useDeckTextPreferencesStore.setState({ manaCost: true });
    openEditor({ commander: null, cards: [row("Card", { manaCost })] });

    expect(outline()[0]?.[1]).toBe(`1 Card ${words}`);
  });

  it("shows the prices once asked, and says which card has none", async () => {
    openEditor();
    expect(view()).not.toHaveTextContent("USD");

    await press("Show prices");

    expect(outline().slice(1, 4)).toEqual([
      ["Lands 8 · USD 0.80Subtotal USD 0.80", "8 Forest USD 0.10"],
      [
        "Creatures 2 · USD 0.75Subtotal USD 0.75",
        "1 Elvish Mystic USD 0.50",
        "1 Kitchen Finks USD 0.25",
      ],
      [
        "Artifacts 1 · no priceSubtotal unknown: no card in this group has a price",
        "1 Sol Ring no price",
      ],
    ]);
  });

  it("offers nothing that edits or moves a card", () => {
    openEditor();

    const names = within(view())
      .getAllByRole("button")
      .map((control) => control.textContent);
    expect(names).toEqual([
      "Copy the list",
      "Print",
      "Show mana costs",
      "Show prices",
      "Lands 8 ",
      "Creatures 2 ",
      "Artifacts 1 ",
    ]);
    expect(view().querySelector("[aria-roledescription]")).toBeNull();
  });

  it("says that a deck without a card is empty", () => {
    openEditor({ commander: null, cards: [] });

    expect(screen.getByText("No cards yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy the list" })).toBeNull();
  });

  it("speaks French, with the names of the French cards", async () => {
    server.use(
      http.get("/api/cache/search", () =>
        HttpResponse.json({
          hit: true,
          data: {
            ...EMPTY_SEARCH_RESPONSE,
            total_cards: 1,
            data: [
              aScryfallCard({
                name: "Sol Ring",
                lang: "fr",
                printed_name: "Anneau solaire",
              }),
            ],
          },
        })
      )
    );
    openEditor({}, "fr");

    expect(
      await within(view("Vue texte")).findByText("Anneau solaire")
    ).toBeInTheDocument();
    expect(outline("Vue texte")[4]).toEqual(["Réserve 3", "3 Negate"]);
    expect(printedPage()).toHaveTextContent("Anneau solaire");
    expect(view("Vue texte")).toHaveTextContent(
      "La copie contient les noms anglais, que l’import sait lire."
    );
    await press("Copier la liste");
    expect(copied()).toContain("1 Sol Ring");
  });
});

describe("the copy", () => {
  it("holds the whole deck, a folded group included, and says so", async () => {
    openEditor();
    expect(view()).not.toHaveTextContent("Collapsed groups");
    await press(/^Creatures ?2/);

    await press("Copy the list");

    expect(view()).toHaveTextContent(
      "Collapsed groups are copied and printed too."
    );
    expect(copied().split("\n")).toEqual([
      "Commander",
      "1 Omnath",
      "",
      "Deck",
      "8 Forest",
      "1 Elvish Mystic",
      "1 Kitchen Finks",
      "1 Sol Ring",
      "",
      "Sideboard",
      "3 Negate",
    ]);
    expect(button("Copied")).toBeInTheDocument();
  });

  it("leaves out the costs and the prices on screen", async () => {
    useDeckTextPreferencesStore.setState({ manaCost: true, price: true });
    openEditor();

    await press("Copy the list");

    expect(copied()).toContain("\n1 Elvish Mystic\n");
    expect(copied()).not.toMatch(/[{$]|USD/);
  });

  it("holds what the filter keeps, and the page says how much that is", async () => {
    openEditor();
    await press("Find a card");
    await userEvent.type(screen.getByRole("searchbox"), "elvish");
    await press("Copy the list");

    expect(outline()).toEqual([["Creatures 1 of 2", "1 Elvish Mystic"]]);
    expect(copied()).toBe("Deck\n1 Elvish Mystic");
    expect(view()).toHaveTextContent("1 of 12 cards");
    expect(view()).toHaveTextContent(
      "The filter also applies to the copy and the print."
    );
    expect(printedPage()).toHaveTextContent("1 of 12 cards");
  });

  it("cannot be asked for when the filter keeps nothing", async () => {
    openEditor();
    await press("Find a card");
    await userEvent.type(screen.getByRole("searchbox"), "zzz");

    expect(button("Copy the list")).toBeDisabled();
    expect(button("Print")).toBeDisabled();
    expect(view()).toHaveTextContent("0 of 12 cards");
  });

  it("gives the text to copy by hand when the browser refuses", async () => {
    writeText.mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    openEditor();

    await press("Copy the list");

    expect(screen.getByRole("alert")).toHaveTextContent(/^Could not copy/);
    expect(
      screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text to copy" })
        .value
    ).toMatch(/^Commander\n1 Omnath\n\nDeck\n8 Forest\n/);
    expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
  });
});

describe("the printed page", () => {
  it("holds the deck's name, its format, its counts and every group, folded or not", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    openEditor();
    await press(/^Creatures ?2/);

    await press("Print");

    expect(print).toHaveBeenCalledOnce();
    const page = printedPage();
    expect(page).not.toBeVisible();
    expect(page.querySelector("h1")).toHaveTextContent("Elves & Friends");
    expect(page.querySelector("p")).toHaveTextContent("Commander · 12 cards");
    expect([...page.querySelectorAll("h2, li")].map(words)).toEqual([
      "Commander 1",
      "1 Omnath",
      "Lands 8",
      "8 Forest",
      "Creatures 2",
      "1 Elvish Mystic",
      "1 Kitchen Finks",
      "Artifacts 1",
      "1 Sol Ring",
      "Sideboard 3",
      "3 Negate",
    ]);
    expect(page.querySelector("button, img, svg, a")).toBeNull();
  });

  it("writes the costs and the prices as text when they are on screen", () => {
    useDeckTextPreferencesStore.setState({ manaCost: true, price: true });
    openEditor();

    const lines = [...printedPage().querySelectorAll("li")].map(words);
    expect(lines).toContain("1 Kitchen Finks {1}{G/W}{G/W} USD 0.25");
    expect(lines).toContain("1 Sol Ring {1} no price");
  });

  it("goes away with the view", async () => {
    openEditor();
    expect(printedPage()).toBeInTheDocument();

    await press("List view");

    expect(document.querySelector("[data-deck-print]")).toBeNull();
  });
});

describe("selecting several cards", () => {
  it("ends when the text opens, and starts again from nothing", async () => {
    useDeckViewPreferencesStore.setState({ viewMode: "list" });
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");

    await press("Text view");

    expect(screen.queryByRole("button", { name: "Select several" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    await press("List view");
    expect(button("Select several")).toHaveAttribute("aria-pressed", "false");
    await press("Select several");
    expect(button("Select Sol Ring")).toHaveAttribute("aria-pressed", "false");
  });

  it("is not in the phone's sheet either", async () => {
    setScreenWidth(390);
    openEditor();

    await press("Layout");

    const sheet = within(await screen.findByRole("dialog"));
    expect(sheet.getByRole("button", { name: "Find a card" })).toBeVisible();
    expect(sheet.queryByRole("button", { name: "Select several" })).toBeNull();
  });

  it("leaves Ctrl+A to the browser, which selects the text", () => {
    openEditor();
    const heading = button(/^Lands/);
    act(() => heading.focus());

    const isLeft = fireEvent.keyDown(heading, { key: "a", ctrlKey: true });

    expect(isLeft).toBe(true);
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  });
});
