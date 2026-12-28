/**
 * The in-deck filter over every zone (I-37 slice 6): it narrows the zone on
 * screen, the tabs say how many cards it finds in each one, and a bulk action
 * on a side zone never reaches a card it hides. `DeckEditor.filter.test.tsx`
 * covers the filter itself, on the main deck.
 *
 * Sociable: the real editor, toolbar, filter bar, side lists (their on-demand
 * chunks included) and stores, inside a real `DndContext`.
 */
import { DndContext } from "@dnd-kit/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckEditor } from "./DeckEditor";

const LLANOWAR = aDeckCard({
  id: "llanowar",
  name: "Llanowar Elves",
  typeLine: "Creature — Elf Druid",
  category: "creature",
});
const FORESTS = aDeckCard({
  id: "forest",
  name: "Forest",
  typeLine: "Basic Land — Forest",
  category: "land",
  quantity: 8,
});
const NATURALIZE = aDeckCard({
  id: "naturalize",
  name: "Naturalize",
  typeLine: "Instant",
  category: "removal",
  quantity: 3,
  zone: "sideboard",
});
const DUELISTS = aDeckCard({
  id: "duelist",
  name: "Elvish Champion",
  typeLine: "Creature — Elf",
  category: "creature",
  quantity: 2,
  zone: "sideboard",
});
const CRADLE = aDeckCard({
  id: "cradle",
  name: "Gaea's Cradle",
  typeLine: "Legendary Land",
  category: "land",
  zone: "maybeboard",
  isGameChanger: true,
});

/** Nine cards in Main, five in the Sideboard and one in Considering. */
function aThreeZoneDeck(deck: Partial<Deck> = {}): Deck {
  return aDeck({
    cards: [LLANOWAR, FORESTS, NATURALIZE, DUELISTS, CRADLE],
    ...deck,
  });
}

function Editor({ deck }: { readonly deck: Deck }) {
  return (
    <DndContext>
      <DeckEditor deck={deck} onRemoveCard={vi.fn()} />
    </DndContext>
  );
}

function openEditor(deck: Deck, locale: TestLocale = "en") {
  return renderWithProviders(<Editor deck={deck} />, { locale });
}

const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));

/** Opens a zone and waits for its list. */
async function openZone(name: RegExp, card: string) {
  await press(name);
  await screen.findByRole("button", { name: `Remove ${card}` });
}

/** Opens the filter's fields and types in the first one. */
async function find(words: string) {
  await press("Find a card");
  await userEvent.type(
    await screen.findByRole("searchbox", { name: "Name, type or rules text" }),
    words
  );
}

/** The cards on screen, by their remove buttons. */
function shownCards(): readonly string[] {
  return screen
    .queryAllByRole("button", { name: /^Remove (?!a copy|commander|the filter)/ })
    .map((button) => button.getAttribute("aria-label") ?? "")
    .map((label) => label.replace("Remove ", ""));
}

/** The names of the zone tabs, as a screen reader says them. */
function tabNames(): readonly (string | null)[] {
  return screen
    .getAllByRole("button", { name: /^(Main|Sideboard|Considering) \(/ })
    .map((tab) => tab.getAttribute("aria-label"));
}

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "list" },
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the in-deck filter over the zones", () => {
  setupMsw(
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  it.each(["list", "grid"] as const)(
    "narrows the Sideboard in the %s, and says how many of its cards show",
    async (viewMode) => {
      useDeckViewPreferencesStore.setState({ viewMode });
      openEditor(aThreeZoneDeck());
      await openZone(/^Sideboard/, "Naturalize");

      await find("elf");

      expect(shownCards()).toEqual(["Elvish Champion"]);
      expect(screen.getByText("Showing 2 of 5")).toBeInTheDocument();
    }
  );

  it("says on each tab, and in its name, how many cards it finds there", async () => {
    openEditor(aThreeZoneDeck());
    expect(tabNames()).toEqual([
      "Main (9)",
      "Sideboard (5)",
      "Considering (1)",
    ]);

    await find("elf");

    expect(tabNames()).toEqual([
      "Main (9), 1 card found",
      "Sideboard (5), 2 cards found",
      "Considering (1), no card found",
    ]);
    expect(
      screen.getByRole("button", { name: /^Sideboard/ })
    ).toHaveTextContent("Sideboard2/5");
  });

  it("keeps the filter and its open fields from tab to tab", async () => {
    openEditor(aThreeZoneDeck());
    await find("elf");

    await openZone(/^Sideboard/, "Elvish Champion");
    expect(shownCards()).toEqual(["Elvish Champion"]);
    expect(screen.getByRole("searchbox")).toHaveValue("elf");

    await press(/^Main/);
    expect(shownCards()).toEqual(["Llanowar Elves"]);
    expect(screen.getByText("Showing 1 of 9")).toBeInTheDocument();
  });

  it("says where the matches are when this zone has none, and goes there in one press", async () => {
    openEditor(aThreeZoneDeck());
    await openZone(/^Considering/, "Gaea's Cradle");

    await find("elf");

    expect(
      screen.getByText("No card in Considering matches the filters.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show 1 card in the main deck" })
    ).toBeInTheDocument();
    await press("Show 2 cards in the Sideboard");

    expect(shownCards()).toEqual(["Elvish Champion"]);
    const tab = screen.getByRole("button", { name: /^Sideboard/ });
    expect(tab).toHaveAttribute("aria-pressed", "true");
    expect(tab).toHaveFocus();
  });

  it("points to no other zone when no card of the deck matches", async () => {
    openEditor(aThreeZoneDeck());

    await find("counterspell");

    expect(
      screen.getByText("No card in the main deck matches the filters.")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Show \d/ })
    ).not.toBeInTheDocument();
  });

  it("does not say that a zone whose cards are hidden is empty, nor offer to select them", async () => {
    openEditor(aThreeZoneDeck());
    await openZone(/^Considering/, "Gaea's Cradle");

    await find("elf");

    expect(screen.queryByText(/Drop cards here/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Select all" })
    ).not.toBeInTheDocument();
  });

  it("offers the values of every zone, so that a card of another one is found", async () => {
    openEditor(aThreeZoneDeck());
    await press("Find a card");

    await userEvent.selectOptions(
      await screen.findByRole("combobox", { name: "Type" }),
      "Instant"
    );

    await press("Show 3 cards in the Sideboard");
    expect(shownCards()).toEqual(["Naturalize"]);
  });

  it("selects and moves only the cards the filter shows in a side zone", async () => {
    const bulkMoveToZone = vi.fn(async () => undefined);
    useDeckStore.setState({ bulkMoveToZone });
    openEditor(aThreeZoneDeck());
    await openZone(/^Sideboard/, "Naturalize");
    await find("elf");

    await press("Select all");
    expect(screen.getByText("2 cards selected")).toBeInTheDocument();
    await userEvent.click(
      within(
        screen.getByRole("region", { name: "Selected cards" })
      ).getByRole("button", { name: "→ Main" })
    );

    expect(bulkMoveToZone).toHaveBeenCalledExactlyOnceWith(["duelist"], "main");
  });

  it("unticks a card of a side zone that the filter hides, for good", async () => {
    const bulkRemoveCards = vi.fn(async () => undefined);
    useDeckStore.setState({ bulkRemoveCards });
    openEditor(aThreeZoneDeck());
    await openZone(/^Sideboard/, "Naturalize");
    await press("Select all");

    await find("elf");
    await press("Clear all");

    expect(shownCards()).toHaveLength(2);
    await press("Delete");
    expect(bulkRemoveCards).toHaveBeenCalledExactlyOnceWith(["duelist"]);
  });

  it("names a card that joins the open side zone out of sight", async () => {
    const view = openEditor(aThreeZoneDeck());
    await openZone(/^Sideboard/, "Naturalize");
    await find("elf");

    const deck = aThreeZoneDeck();
    const duress = aDeckCard({ id: "duress", name: "Duress", zone: "sideboard" });
    view.rerender(<Editor deck={{ ...deck, cards: [...deck.cards, duress] }} />);

    expect(
      screen.getByText(
        "Duress is now in the Sideboard, but the filters hide it."
      )
    ).toBeInTheDocument();
  });

  it("offers no filter in a side zone without cards", async () => {
    openEditor(aThreeZoneDeck({ cards: [LLANOWAR, FORESTS] }));

    await press(/^Sideboard/);

    expect(
      await screen.findByText(/^The sideboard .* Drop cards here/)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Find a card" })
    ).not.toBeInTheDocument();
  });

  it("gives its line to the open filter on a phone, and the focus back once it closes", async () => {
    openEditor(aThreeZoneDeck());
    await openZone(/^Sideboard/, "Naturalize");
    const toggle = screen.getByRole("button", { name: "Find a card" });
    expect(toggle.parentElement).not.toHaveClass("max-sm:hidden");

    await find("elf");
    expect(toggle.parentElement).toHaveClass("max-sm:hidden");
    await press("Close the filters");

    expect(toggle.parentElement).not.toHaveClass("max-sm:hidden");
    expect(toggle).toHaveFocus();
  });

  it("speaks French on the tabs and in the message", async () => {
    openEditor(aThreeZoneDeck(), "fr");
    await press("Trouver une carte");
    await userEvent.type(await screen.findByRole("searchbox"), "cradle");

    expect(
      screen.getByRole("button", {
        name: "À considérer (1), 1 carte trouvée",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Aucune carte du deck principal ne correspond aux filtres."
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Voir 1 carte dans « À considérer »",
      })
    ).toBeInTheDocument();
  });
});

// The list and the brackets are Commander's
// (https://magic.wizards.com/en/formats/commander, read 2026-12-23).
describe("the Game Changers in the in-deck filter", () => {
  setupMsw(
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  it("are offered only in a format with brackets", async () => {
    openEditor(aThreeZoneDeck({ format: "modern" }));

    await press("Find a card");

    expect(
      await screen.findByRole("combobox", { name: "Type" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: "Game Changers only" })
    ).not.toBeInTheDocument();
  });

  it("stop hiding cards once the deck changes to a format without brackets", async () => {
    const view = openEditor(aThreeZoneDeck());
    await press("Find a card");
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Game Changers only" })
    );
    expect(shownCards()).toEqual([]);

    view.rerender(<Editor deck={aThreeZoneDeck({ format: "modern" })} />);

    expect(shownCards()).toEqual(["Forest", "Llanowar Elves"]);
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
    expect(tabNames()).toEqual([
      "Main (9)",
      "Sideboard (5)",
      "Considering (1)",
    ]);
  });
});
