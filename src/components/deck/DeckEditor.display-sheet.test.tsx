/**
 * The deck's display controls on a phone (I-117): Layout, in the builder's
 * toolbar, opens a sheet with the sort, the grouping, the view, the filter and the
 * selection, which take three bars on a wider screen.
 *
 * Sociable: the real editor, toolbar, sheet, filter and stores, inside a real
 * `DndContext`; the fake deck API answers the saves. jsdom applies no style, so
 * the wide screen's bars are on the page too: the tests look inside the sheet.
 */
import { DndContext } from "@dnd-kit/core";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { deckDisplaySheetCode } from "./DeckDisplaySheetSlot";
import { EditorUnderToolbar } from "./testing/editor-under-toolbar";
import { deckFilterBarCode } from "./MainZoneToolbar";
import { mainSelectionBarCode } from "./MainSelectionBarSlot";

setupMsw(
  ...deckApiHandlers(createInMemoryDeckApi()),
  // The rows' names in the player's language, which this file does not need.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  )
);

/** Three cards whose order by mana value is not their order by name. */
const CARDS: readonly DeckCard[] = [
  aDeckCard({
    id: "wurm",
    name: "Wurmcoil Engine",
    cmc: 6,
    category: "artifact",
  }),
  aDeckCard({ id: "sol", name: "Sol Ring", cmc: 1, category: "artifact" }),
  aDeckCard({
    id: "elf",
    name: "Llanowar Elves",
    cmc: 1,
    category: "creature",
  }),
];

function openEditor(
  cards: readonly DeckCard[] = CARDS,
  locale: TestLocale = "en"
) {
  return renderWithProviders(
    <DndContext>
      <EditorUnderToolbar
        deck={aDeck({ cards: [...cards] })}
        onRemoveCard={vi.fn()}
      />
    </DndContext>,
    { locale }
  );
}

const displayButton = (name = "Layout"): HTMLElement =>
  screen.getByRole("button", { name });

/** Opens the sheet, and answers what is inside it. */
async function openSheet() {
  await userEvent.click(displayButton());
  return within(await screen.findByRole("dialog", { name: "Deck view" }));
}

/** The names of the main deck's cards, in the order on screen. */
const shownCards = (): readonly string[] =>
  screen
    .getAllByRole("button", { name: /^Remove /, hidden: true })
    .map((control) => control.getAttribute("aria-label") ?? "")
    .map((label) => label.replace("Remove ", ""));

// The chunks are there, as once the page is idle.
beforeAll(async () => {
  await deckDisplaySheetCode.load();
  await deckFilterBarCode.load();
  await mainSelectionBarCode.load();
});

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "list" },
    true
  );
  useDeckStore.setState(
    {
      ...useDeckStore.getInitialState(),
      sortField: "cmc",
      sortDirection: "asc",
      groupBy: "type",
    },
    true
  );
});

describe("the deck's display sheet", () => {
  it("sorts and groups the deck, says what is chosen, and stays open", async () => {
    openEditor();
    const sheet = await openSheet();
    const sorts = within(sheet.getByRole("group", { name: "Sort by" }));
    const groups = within(sheet.getByRole("group", { name: "Group by" }));
    expect(sorts.getByRole("button", { pressed: true })).toHaveTextContent(
      "CMC"
    );
    expect(groups.getByRole("button", { pressed: true })).toHaveTextContent(
      "By Type"
    );

    await userEvent.click(groups.getByRole("button", { name: "Ungrouped" }));
    await userEvent.click(sorts.getByRole("button", { name: "Name" }));

    expect(sorts.getByRole("button", { pressed: true })).toHaveTextContent(
      "Name"
    );
    expect(shownCards()).toEqual([
      "Llanowar Elves",
      "Sol Ring",
      "Wurmcoil Engine",
    ]);
    // The chosen field pressed again turns the order round.
    await userEvent.click(sorts.getByRole("button", { name: "Name" }));
    expect(shownCards()).toEqual([
      "Wurmcoil Engine",
      "Sol Ring",
      "Llanowar Elves",
    ]);
  });

  it("switches between the list and the grid, and folds every group", async () => {
    openEditor();
    const sheet = await openSheet();

    await userEvent.click(sheet.getByRole("button", { name: "Collapse all" }));
    expect(
      sheet.getByRole("button", { name: "Expand all" })
    ).toBeInTheDocument();

    await userEvent.click(sheet.getByRole("button", { name: "Grid view" }));
    expect(
      sheet.getByRole("group", { name: "Cards per row" })
    ).toBeInTheDocument();
    expect(useDeckViewPreferencesStore.getState().viewMode).toBe("grid");
  });

  it("leaves for the filter's field when the player looks for a card", async () => {
    openEditor();
    const sheet = await openSheet();

    await userEvent.click(sheet.getByRole("button", { name: "Find a card" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await focusSettles();
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("leaves for the selection bar when the player selects several cards", async () => {
    openEditor();
    const sheet = await openSheet();

    await userEvent.click(
      sheet.getByRole("button", { name: "Select several" })
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await focusSettles();
    expect(screen.getByRole("button", { name: "Select all" })).toHaveFocus();
  });

  it("gives the focus back to its button on Escape", async () => {
    openEditor();
    await openSheet();

    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(displayButton()).toHaveFocus());
  });

  it("has nothing to find, select or fold in a deck without cards", async () => {
    openEditor([]);
    const sheet = await openSheet();

    expect(sheet.queryByRole("button", { name: "Find a card" })).toBeNull();
    expect(sheet.queryByRole("button", { name: "Select several" })).toBeNull();
    expect(sheet.queryByRole("button", { name: "Collapse all" })).toBeNull();
    expect(sheet.getByRole("group", { name: "Sort by" })).toBeInTheDocument();
  });
});

describe("the button of the deck's display sheet", () => {
  it("says the sort and the grouping only when they are not the default ones", () => {
    openEditor();
    expect(displayButton()).toHaveAccessibleDescription("");

    act(() => {
      useDeckStore.getState().setSortField("price");
      useDeckStore.getState().setSortDirection("desc");
    });
    expect(displayButton()).toHaveAccessibleDescription(
      "Price (descending) · By Type"
    );

    act(() => {
      useDeckStore.getState().setSortField("cmc");
      useDeckStore.getState().setSortDirection("asc");
      useDeckStore.getState().setGroupBy("color");
    });
    expect(displayButton()).toHaveAccessibleDescription(
      "CMC (ascending) · By Color"
    );
  });

  it("speaks French", () => {
    act(() => useDeckStore.getState().setSortDirection("desc"));
    openEditor(CARDS, "fr");

    expect(displayButton("Affichage")).toHaveAccessibleDescription(
      "CMC (décroissant) · Par type"
    );
  });

  it("says nothing of the main deck's sort over another zone", async () => {
    act(() => useDeckStore.getState().setSortDirection("desc"));
    openEditor();

    await userEvent.click(screen.getByRole("button", { name: /^Sideboard/ }));

    expect(displayButton()).toHaveAccessibleDescription("");
  });
});

/** Lets a closed dialog give the focus back, which Radix does after a timeout. */
function focusSettles(): Promise<void> {
  return act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
}
