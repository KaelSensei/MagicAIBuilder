/**
 * The deck editor remembers how a player looks at a deck (I-37 slice 2):
 * the view and the cards per row (requirement 2.2), the folded groups of each
 * deck and the control that folds them all (requirement 3.1).
 *
 * Sociable: the real editor, toolbar, rows and stores, inside a real
 * `DndContext`. "Reopening" unmounts the editor and reads the browser's
 * storage again, as a page reload does.
 */
import { DndContext, useDndContext } from "@dnd-kit/core";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GroupBy } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import {
  DECK_VIEW_PREFERENCES_STORAGE_KEY,
  useDeckViewPreferencesStore,
} from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckEditor } from "./DeckEditor";

const LLANOWAR = aDeckCard({
  id: "llanowar",
  name: "Llanowar Elves",
  category: "creature",
  cmc: 1,
});
const FORESTS = aDeckCard({
  id: "forest",
  name: "Forest",
  category: "land",
  cmc: 0,
  quantity: 8,
});

/** A deck with one creature and eight Forests, in two groups by type. */
function elvesDeck(id: string): Deck {
  return aDeck({ id, cards: [LLANOWAR, FORESTS] });
}

/** Lists the drop targets a drag can reach: those with an element on the page. */
function DropTargets() {
  const { droppableContainers } = useDndContext();
  const [ids, setIds] = useState("");
  // Read on demand: a target's element arrives through a ref, which renders
  // nothing again.
  return (
    <button
      type="button"
      onClick={() =>
        setIds(
          droppableContainers
            .getEnabled()
            .filter((container) => container.node.current?.isConnected)
            .map((container) => String(container.id))
            .join(" ")
        )
      }
    >
      Drop targets: {ids}
    </button>
  );
}

interface EditorOptions {
  readonly groupBy?: GroupBy;
  readonly locale?: TestLocale;
}

/** Opens `deck` in the editor, grouped by type unless told otherwise. */
function openEditor(
  deck: Deck,
  { groupBy = "type", locale = "en" }: EditorOptions = {}
) {
  useDeckStore.setState({
    ...useDeckStore.getInitialState(),
    decks: { [deck.id]: deck },
    activeDeckId: deck.id,
    groupBy,
  });
  return renderWithProviders(
    <DndContext>
      <DeckEditor deck={deck} onRemoveCard={vi.fn()} />
      <DropTargets />
    </DndContext>,
    { locale }
  );
}

/** Loads the page again: memory is lost, what the browser stored is read back. */
async function reload(): Promise<void> {
  cleanup();
  const stored = localStorage.getItem(DECK_VIEW_PREFERENCES_STORAGE_KEY);
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  localStorage.setItem(DECK_VIEW_PREFERENCES_STORAGE_KEY, stored ?? "null");
  await useDeckViewPreferencesStore.persist.rehydrate();
}

function groupHeading(label: RegExp) {
  return screen.getByRole("button", { name: label });
}

/** The remove button of a card's row, there exactly when the row is. */
function rowOf(name: string) {
  return screen.queryByRole("button", { name: `Remove ${name}` });
}

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the deck editor's view", () => {
  setupMsw(
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  it("reopens in the list view the player left", async () => {
    openEditor(elvesDeck("deck-1"));
    await userEvent.click(screen.getByRole("button", { name: "List view" }));

    await reload();
    openEditor(elvesDeck("deck-1"));

    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(groupHeading(/^Creatures/)).toBeInTheDocument();
  });
});

describe("the deck editor's groups", () => {
  setupMsw(
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  beforeEach(() => {
    useDeckViewPreferencesStore.setState({ viewMode: "list" });
  });

  it("keeps a folded group folded, with its number of cards, when the deck is reopened", async () => {
    openEditor(elvesDeck("deck-1"));
    await userEvent.click(groupHeading(/^Lands/));

    await reload();
    openEditor(elvesDeck("deck-1"));

    expect(groupHeading(/^Lands ?8/)).toHaveAttribute("aria-expanded", "false");
    expect(rowOf("Forest")).not.toBeInTheDocument();
    expect(groupHeading(/^Creatures/)).toHaveAttribute("aria-expanded", "true");
    expect(rowOf("Llanowar Elves")).toBeInTheDocument();
  });

  it("folds every group from one control", async () => {
    openEditor(elvesDeck("deck-1"));

    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));

    expect(rowOf("Forest")).not.toBeInTheDocument();
    expect(rowOf("Llanowar Elves")).not.toBeInTheDocument();
    expect(groupHeading(/^Lands/)).toBeInTheDocument();
  });

  it("offers to open the groups once they are all folded, and opens them", async () => {
    openEditor(elvesDeck("deck-1"));
    await userEvent.click(groupHeading(/^Lands/));
    await userEvent.click(groupHeading(/^Creatures/));

    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));

    expect(rowOf("Forest")).toBeInTheDocument();
    expect(rowOf("Llanowar Elves")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Collapse all" })
    ).toBeInTheDocument();
  });

  it("offers no control for groups on a deck without cards", () => {
    openEditor(aDeck({ id: "deck-1" }));

    expect(
      screen.queryByRole("button", { name: /^(Collapse|Expand) all$/ })
    ).not.toBeInTheDocument();
  });

  it("offers no control for groups on an ungrouped deck without cards", () => {
    openEditor(aDeck({ id: "deck-1" }), { groupBy: "none" });

    expect(
      screen.queryByRole("button", { name: "Collapse all" })
    ).not.toBeInTheDocument();
  });

  it("keeps a folded group a drop target for a dragged card", async () => {
    openEditor(elvesDeck("deck-1"));

    await userEvent.click(groupHeading(/^Lands/));
    const dropTargets = screen.getByRole("button", { name: /^Drop targets/ });
    await userEvent.click(dropTargets);

    expect(dropTargets).toHaveTextContent("deck-category-land");
  });

  it("remembers the folds of each deck apart, under any grouping", async () => {
    openEditor(elvesDeck("deck-1"), { groupBy: "cmc" });
    await userEvent.click(groupHeading(/^1 CMC/));

    await reload();
    openEditor(elvesDeck("deck-2"), { groupBy: "cmc" });
    expect(rowOf("Llanowar Elves")).toBeInTheDocument();

    await reload();
    openEditor(elvesDeck("deck-1"), { groupBy: "cmc" });
    expect(rowOf("Llanowar Elves")).not.toBeInTheDocument();
  });

  it("names the control in the player's language", async () => {
    openEditor(elvesDeck("deck-1"), { locale: "fr" });

    await userEvent.click(screen.getByRole("button", { name: "Tout replier" }));

    expect(
      screen.getByRole("button", { name: "Tout déplier" })
    ).toBeInTheDocument();
  });

  it("folds a group from the keyboard and keeps the focus on its heading", async () => {
    openEditor(elvesDeck("deck-1"));
    groupHeading(/^Lands/).focus();

    await userEvent.keyboard("{Enter}");

    expect(groupHeading(/^Lands/)).toHaveAttribute("aria-expanded", "false");
    expect(groupHeading(/^Lands/)).toHaveFocus();
  });
});

describe("the deck editor's groups in the grid (I-37 requirement 2.3)", () => {
  setupMsw(
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  it("shows each group's heading with its number of cards", () => {
    openEditor(elvesDeck("deck-1"));

    expect(groupHeading(/^Lands ?8/)).toHaveAttribute("aria-expanded", "true");
    expect(groupHeading(/^Creatures ?1/)).toBeInTheDocument();
    expect(rowOf("Forest")).toBeInTheDocument();
  });

  it("folds and opens every group from the same control as the list", async () => {
    openEditor(elvesDeck("deck-1"));

    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));

    expect(rowOf("Forest")).not.toBeInTheDocument();
    expect(rowOf("Llanowar Elves")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));

    expect(rowOf("Forest")).toBeInTheDocument();
    expect(rowOf("Llanowar Elves")).toBeInTheDocument();
  });

  it("keeps the commander's tile above the groups when they are all folded", async () => {
    openEditor({
      ...elvesDeck("deck-1"),
      commander: aDeckCard({ id: "ezuri", name: "Ezuri, Renegade Leader" }),
    });

    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));

    expect(
      screen.getByRole("button", { name: "Remove commander" })
    ).toBeInTheDocument();
  });

  it("opens the list with the groups folded in the grid", async () => {
    openEditor(elvesDeck("deck-1"));
    await userEvent.click(groupHeading(/^Lands/));

    await userEvent.click(screen.getByRole("button", { name: "List view" }));

    expect(groupHeading(/^Lands/)).toHaveAttribute("aria-expanded", "false");
    expect(groupHeading(/^Creatures/)).toHaveAttribute("aria-expanded", "true");
  });

  it("makes each group of a deck grouped by type a drop target, folded or not", async () => {
    openEditor(elvesDeck("deck-1"));
    await userEvent.click(groupHeading(/^Lands/));

    const dropTargets = screen.getByRole("button", { name: /^Drop targets/ });
    await userEvent.click(dropTargets);

    expect(dropTargets).toHaveTextContent("deck-category-land");
    expect(dropTargets).toHaveTextContent("deck-category-creature");
  });
});
