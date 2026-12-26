/**
 * Selecting several cards of the main deck (I-37 slice 9, requirements 5.1 and
 * 5.2): a player ticks cards, moves or removes them together, and takes that
 * back in one undo.
 *
 * Sociable: the real editor, toolbar, filter, groups, rows, tiles and stores,
 * inside a real `DndContext`; the fake deck API answers the saves.
 */
import { DndContext } from "@dnd-kit/core";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "@/hooks/useToast";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import {
  createInMemoryDeckApi,
  DeckApiRefusal,
} from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckEditor } from "./DeckEditor";
import { mainSelectionBarCode } from "./MainSelectionBarSlot";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";

const deckApi = createInMemoryDeckApi();

setupMsw(
  ...deckApiHandlers(deckApi),
  // The rows' names in the player's language, which this file does not need.
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  )
);

/** A main deck row whose id is its name. */
function row(
  name: string,
  category: DeckCard["category"],
  quantity = 1
): DeckCard {
  return aDeckCard({ id: name, name, category, quantity, cmc: 1 });
}

/** Two artifacts, three creatures, then eight Forests: the groups in the order on screen. */
const CARDS: readonly DeckCard[] = [
  row("Arcane Signet", "artifact"),
  row("Sol Ring", "artifact"),
  row("Birds of Paradise", "creature"),
  row("Elvish Mystic", "creature"),
  row("Llanowar Elves", "creature"),
  row("Forest", "land", 8),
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
        <DeckEditor
          deck={deck}
          onRemoveCard={(id) => void removeCard(id)}
          onCardClick={onCardClick}
        />
      )}
    </DndContext>
  );
}

function openEditor(locale: TestLocale = "en") {
  return renderWithProviders(<OpenDeck />, { locale });
}

const button = (name: string | RegExp): HTMLElement =>
  screen.getByRole("button", { name });
const box = (name: string): HTMLElement => button(`Select ${name}`);
/** A grid tile's image, which opens the choice of its printing. */
const image = (name: string): HTMLElement =>
  button(`Change the printing of ${name}`);
const press = (name: string | RegExp) => userEvent.click(button(name));
const bar = (): HTMLElement =>
  screen.getByRole("region", { name: "Selected cards" });

/** The names of the ticked cards on screen, in reading order. */
function ticked(): readonly string[] {
  return screen
    .queryAllByRole("button", { name: /^Select (?!all|several)/ })
    .filter((control) => control.getAttribute("aria-pressed") === "true")
    .map((control) => control.getAttribute("aria-label") ?? "")
    .map((label) => label.replace("Select ", ""));
}

/** The names of the cards the store holds in a zone. */
function inZone(zone: DeckZone): readonly string[] {
  return (useDeckStore.getState().decks["deck-1"]?.cards ?? [])
    .filter((card) => card.zone === zone)
    .map((card) => card.name);
}

/** The names of the cards the store files under a category. */
function inCategory(category: DeckCard["category"]): readonly string[] {
  return (useDeckStore.getState().decks["deck-1"]?.cards ?? [])
    .filter((card) => card.category === category)
    .map((card) => card.name);
}

/** The messages on screen, with their kind. */
const toasts = () =>
  useToastStore.getState().toasts.map(({ type, message }) => [type, message]);

// The bar's chunk is there, as once the page is idle; `MainZoneToolbar.test`
// covers the wait for it.
beforeAll(() => mainSelectionBarCode.load());
beforeAll(() => secondaryZoneCode.load());

beforeEach(() => {
  onCardClick.mockClear();
  useToastStore.setState({ toasts: [] });
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "list" },
    true
  );
  useDeckStore.setState(
    {
      ...useDeckStore.getInitialState(),
      decks: {
        "deck-1": aDeck({ cards: [...CARDS] }),
        "deck-2": aDeck({ id: "deck-2", cards: [...CARDS] }),
      },
      activeDeckId: "deck-1",
    },
    true
  );
});

describe("selecting several cards of the main deck", () => {
  it("moves the ticked cards to Considering, and brings them back in one undo", async () => {
    openEditor();
    await press("Select several");
    await press("Select Elvish Mystic");
    await press("Select Sol Ring");
    expect(ticked()).toEqual(["Sol Ring", "Elvish Mystic"]);

    await press("→ Considering");

    await waitFor(() =>
      expect(inZone("maybeboard")).toEqual(["Sol Ring", "Elvish Mystic"])
    );
    expect(ticked()).toEqual([]);
    await act(() => useDeckStore.getState().undo());
    expect(inZone("maybeboard")).toEqual([]);
    expect(box("Sol Ring")).toHaveAttribute("aria-pressed", "false");
  });

  it("removes the ticked cards, and brings them back in one undo", async () => {
    openEditor();
    await press("Select several");
    await press("Select Elvish Mystic");
    await press("Select Forest");

    await press("Delete");
    await waitFor(() => expect(inZone("main")).toHaveLength(4));

    await act(() => useDeckStore.getState().undo());
    expect(inZone("main")).toHaveLength(6);
  });

  it("files the ticked cards under a category, and files them back in one undo", async () => {
    openEditor();
    await press("Select several");
    await press("Select Elvish Mystic");
    await press("Select Sol Ring");

    await press("Category");
    await userEvent.click(await screen.findByRole("button", { name: "Ramp" }));

    await waitFor(() =>
      expect(inCategory("ramp")).toEqual(["Sol Ring", "Elvish Mystic"])
    );
    expect(ticked()).toEqual([]);
    expect(button("Select all")).toHaveFocus();
    expect(button("Category")).toBeDisabled();

    await act(() => useDeckStore.getState().undo());
    expect(inCategory("ramp")).toEqual([]);
    expect(inCategory("artifact")).toEqual(["Arcane Signet", "Sol Ring"]);
  });

  it("says how many copies are now under the category, in the player's language", async () => {
    openEditor("fr");
    await press("Sélectionner");
    await press("Sélectionner Forest");
    await press("Sélectionner Sol Ring");

    await press("Catégorie");
    await userEvent.click(
      await screen.findByRole("button", { name: "Accélération de mana" })
    );

    await waitFor(() =>
      expect(toasts()).toEqual([
        [
          "success",
          "9 cartes sont maintenant dans la catégorie Accélération de mana.",
        ],
      ])
    );
  });

  it("counts only the copies that were filed when the server refuses a card", async () => {
    deckApi.updateCardCategory.mockRejectedValueOnce(new DeckApiRefusal(500));
    openEditor();
    await press("Select several");
    await press("Select Elvish Mystic");
    await press("Select Sol Ring");

    await press("Category");
    await userEvent.click(await screen.findByRole("button", { name: "Ramp" }));

    await waitFor(() =>
      expect(toasts()).toEqual([
        ["error", { key: "deck.sync.cardCategoryFailed" }],
        ["success", "1 card is now under Ramp."],
      ])
    );
  });

  it("confirms nothing when no card could be filed", async () => {
    deckApi.updateCardCategory.mockRejectedValueOnce(new DeckApiRefusal(500));
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");

    await press("Category");
    await userEvent.click(await screen.findByRole("button", { name: "Ramp" }));

    await waitFor(() => expect(inCategory("artifact")).toContain("Sol Ring"));
    await waitFor(() => expect(toasts()).toHaveLength(1));
    expect(toasts()).toEqual([
      ["error", { key: "deck.sync.cardCategoryFailed" }],
    ]);
  });

  it("offers no category in the Sideboard, whose cards show none", async () => {
    const [ring, ...others] = CARDS;
    useDeckStore.setState({
      decks: {
        "deck-1": aDeck({ cards: [{ ...ring, zone: "sideboard" }, ...others] }),
      },
    });
    openEditor();
    await press(/^Sideboard/);
    await press("Select Arcane Signet");

    expect(button("Delete")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Category" })).toBeNull();
  });

  it("shows no box until the player selects, and none once done", async () => {
    openEditor();
    expect(
      screen.queryByRole("button", { name: "Select Sol Ring" })
    ).toBeNull();

    await press("Select several");
    await press("Select Sol Ring");
    await press("Done");

    expect(
      screen.queryByRole("button", { name: "Select Sol Ring" })
    ).toBeNull();
    await press("Select several");
    expect(ticked()).toEqual([]);
  });

  it("counts copies, as the Main tab does", async () => {
    openEditor();
    await press("Select several");
    await press("Select Forest");
    await press("Select Sol Ring");

    expect(within(bar()).getByText("9 cards selected")).toBeInTheDocument();

    await press("Select all");
    expect(within(bar()).getByText("13 cards selected")).toBeInTheDocument();
    expect(button("Deselect all")).toBeInTheDocument();
  });

  it("keeps its actions in place, disabled, while no card is ticked", async () => {
    openEditor();
    await press("Select several");

    expect(button("→ Sideboard")).toBeDisabled();
    expect(button("→ Considering")).toBeDisabled();
    expect(button("Delete")).toBeDisabled();
  });

  it("leaves the card's own actions working", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");
    await press("Select Forest");

    await press("Remove Sol Ring");

    await waitFor(() => expect(inZone("main")).not.toContain("Sol Ring"));
    expect(ticked()).toEqual(["Forest"]);
    expect(button("Drag Forest to reorder")).toBeInTheDocument();
  });

  it("starts afresh in the deck opened next", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");

    act(() => useDeckStore.setState({ activeDeckId: "deck-2" }));

    expect(
      screen.queryByRole("button", { name: "Select Sol Ring" })
    ).toBeNull();
    await press("Select several");
    expect(ticked()).toEqual([]);
  });

  it("does not start again when the player comes back to the first deck", async () => {
    openEditor();
    await press("Select several");

    act(() => useDeckStore.setState({ activeDeckId: "deck-2" }));
    act(() => useDeckStore.setState({ activeDeckId: "deck-1" }));

    expect(
      screen.queryByRole("button", { name: "Select Sol Ring" })
    ).toBeNull();
  });

  it("speaks French", async () => {
    openEditor("fr");
    await press("Sélectionner");
    await press("Sélectionner Sol Ring");

    expect(
      screen.getByRole("region", { name: "Cartes sélectionnées" })
    ).toHaveTextContent(
      "Tout sélectionner1 carte sélectionnéeTerminer→ Réserve→ À considérerCatégorieSupprimer"
    );
  });
});

describe("a range of cards", () => {
  it("is ticked with Shift, over the groups, in the order on screen", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");

    fireEvent.click(box("Elvish Mystic"), { shiftKey: true });

    expect(ticked()).toEqual([
      "Sol Ring",
      "Birds of Paradise",
      "Elvish Mystic",
    ]);
  });

  it("skips the cards of a folded group", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");
    await press(/^Creatures/);

    fireEvent.click(box("Forest"), { shiftKey: true });
    await press(/^Creatures/);

    expect(ticked()).toEqual(["Sol Ring", "Forest"]);
  });
});

describe("a card pressed with Ctrl or ⌘", () => {
  it.each(["ctrlKey", "metaKey"])(
    "is ticked and starts the selection, without opening the card (%s)",
    (key) => {
      useDeckViewPreferencesStore.setState({ viewMode: "grid" });
      openEditor();

      fireEvent.click(image("Sol Ring"), { [key]: true });

      expect(ticked()).toEqual(["Sol Ring"]);
      expect(onCardClick).not.toHaveBeenCalled();
    }
  );

  it("is ticked from its row in the list too", () => {
    openEditor();

    fireEvent.click(screen.getByText("Sol Ring"), { ctrlKey: true });

    expect(ticked()).toEqual(["Sol Ring"]);
  });

  it("opens on a plain or a Shift press, as before", () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor();

    fireEvent.click(image("Sol Ring"));
    fireEvent.click(image("Sol Ring"), { shiftKey: true });

    expect(onCardClick).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("region", { name: "Selected cards" })).toBeNull();
  });

  it("leaves a choice in the card's category list alone", () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor();

    fireEvent.click(
      screen.getByRole("combobox", { name: "Change category for Sol Ring" }),
      { ctrlKey: true }
    );

    expect(screen.queryByRole("region", { name: "Selected cards" })).toBeNull();
  });
});

describe("a card held under a finger", () => {
  it.each([
    ["list", () => screen.getByText("Sol Ring")],
    ["grid", () => image("Sol Ring")],
  ] as const)(
    "starts the selection with that card, and stays closed (%s)",
    async (viewMode, part) => {
      useDeckViewPreferencesStore.setState({ viewMode });
      openEditor();
      const user = userEvent.setup();

      await user.pointer({ keys: "[TouchA>]", target: part() });
      await waitFor(() => expect(ticked()).toEqual(["Sol Ring"]));
      await user.pointer("[/TouchA]");

      expect(ticked()).toEqual(["Sol Ring"]);
      expect(onCardClick).not.toHaveBeenCalled();
    }
  );
});

describe("Ctrl+A or ⌘+A in the deck", () => {
  it.each(["Control", "Meta"])(
    "starts the selection and ticks every card of the main deck (%s)",
    async (key) => {
      openEditor();
      await userEvent.click(screen.getByText("Sol Ring"));

      await userEvent.keyboard(`{${key}>}a{/${key}}`);

      expect(ticked()).toEqual(CARDS.map((card) => card.name));
    }
  );

  it("ticks only the cards the filter keeps, and selects the words typed in its field", async () => {
    openEditor();
    await press("Find a card");
    await userEvent.type(await screen.findByRole("searchbox"), "elv");

    await userEvent.keyboard("{Control>}a{/Control}");
    expect(screen.queryByRole("region", { name: "Selected cards" })).toBeNull();

    await userEvent.click(screen.getByText("Elvish Mystic"));
    await userEvent.keyboard("{Control>}a{/Control}");
    expect(ticked()).toEqual(["Elvish Mystic", "Llanowar Elves"]);
  });

  it("ticks nothing out of sight, from the Sideboard", async () => {
    openEditor();
    await press(/^Sideboard/);

    await userEvent.keyboard("{Control>}a{/Control}");
    await press(/^Main/);

    expect(screen.queryByRole("region", { name: "Selected cards" })).toBeNull();
  });

  it("does not start a selection in a deck without cards", async () => {
    useDeckStore.setState({ decks: { "deck-1": aDeck({ cards: [] }) } });
    openEditor();
    await press(/^Main/);

    await userEvent.keyboard("{Control>}a{/Control}");

    expect(screen.queryByRole("region", { name: "Selected cards" })).toBeNull();
  });
});

describe("the grid while the player selects", () => {
  it("ticks a card from its image, and keeps the tile's controls", async () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor();
    await press("Select several");

    await press("Select Sol Ring");

    expect(ticked()).toEqual(["Sol Ring"]);
    expect(onCardClick).not.toHaveBeenCalled();
    await press("Remove Sol Ring");
    await waitFor(() => expect(inZone("main")).not.toContain("Sol Ring"));
  });
});

describe("the selection and the in-deck filter", () => {
  async function filterOn(words: string): Promise<void> {
    await press("Find a card");
    await userEvent.type(await screen.findByRole("searchbox"), words);
  }

  it("drops the cards the filter hides, for good", async () => {
    openEditor();
    await press("Select several");
    await press("Select Sol Ring");
    await press("Select Llanowar Elves");

    await filterOn("elves");
    expect(within(bar()).getByText("1 card selected")).toBeInTheDocument();

    await press("Clear all");
    expect(ticked()).toEqual(["Llanowar Elves"]);
  });

  it("selects all the cards the filter keeps, and only them", async () => {
    openEditor();
    await filterOn("elv");
    await press("Select several");

    await press("Select all");
    await press("→ Sideboard");

    await waitFor(() =>
      expect(inZone("sideboard")).toEqual(["Elvish Mystic", "Llanowar Elves"])
    );
  });
});

describe("the focus and the phone", () => {
  it("goes to the bar on the way in, stays there after an action, and comes back on the way out", async () => {
    openEditor();
    await press("Select several");
    expect(button("Select all")).toHaveFocus();

    await press("Select Sol Ring");
    await press("→ Considering");
    expect(button("Select all")).toHaveFocus();

    await press("Done");
    expect(button("Select several")).toHaveFocus();
  });

  it("shows beside the filter's chips on a phone, where the sort and group buttons never do", async () => {
    openEditor();
    await press("Find a card");
    await userEvent.type(await screen.findByRole("searchbox"), "elv");
    await press("Close the filters");

    await press("Select several");

    expect(button("By CMC").closest(".max-sm\\:hidden")).toContainElement(
      button("Select several")
    );
    expect(bar().closest(".max-sm\\:hidden")).toBeNull();
    expect(
      button("Remove the filter “elv”").closest(".max-sm\\:hidden")
    ).toBeNull();
  });
});
