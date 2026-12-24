/**
 * The in-deck filter of the editor (I-37 slice 6, requirements 10.1, 10.3 and
 * 10.4): a player types a word or picks a value and sees only those cards of
 * the main deck, in the list and in the grid.
 *
 * Sociable: the real editor, toolbar, filter bar (its on-demand chunk
 * included), groups, rows and stores, inside a real `DndContext`. MSW stands
 * in for the card catalog, which only the French test reads.
 */
import { DndContext } from "@dnd-kit/core";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import { useDeckViewPreferencesStore } from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckEditor } from "./DeckEditor";

const EZURI = aDeckCard({
  id: "ezuri",
  name: "Ezuri, Renegade Leader",
  manaCost: "{1}{G}{G}",
  cmc: 3,
  typeLine: "Legendary Creature — Elf Warrior",
  oracleText: "{G}: Regenerate another target Elf.",
  colorIdentity: ["G"],
  category: "commander",
});
const LLANOWAR = aDeckCard({
  id: "llanowar",
  name: "Llanowar Elves",
  manaCost: "{G}",
  cmc: 1,
  typeLine: "Creature — Elf Druid",
  oracleText: "{T}: Add {G}.",
  colorIdentity: ["G"],
  category: "creature",
});
const PRIEST = aDeckCard({
  id: "priest",
  name: "Priest of Titania",
  manaCost: "{1}{G}",
  cmc: 2,
  typeLine: "Creature — Elf Druid",
  oracleText: "{T}: Add {G} for each Elf on the battlefield.",
  colorIdentity: ["G"],
  category: "creature",
});
const CRADLE = aDeckCard({
  id: "cradle",
  name: "Gaea's Cradle",
  typeLine: "Legendary Land",
  oracleText: "{T}: Add {G} for each creature you control.",
  colorIdentity: ["G"],
  category: "land",
  isGameChanger: true,
});
const FORESTS = aDeckCard({
  id: "forest",
  name: "Forest",
  typeLine: "Basic Land — Forest",
  oracleText: "({T}: Add {G}.)",
  colorIdentity: ["G"],
  category: "land",
  quantity: 8,
});
const SOL_RING = aDeckCard({
  id: "sol-ring",
  name: "Sol Ring",
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  category: "ramp",
});

/** The French printing the catalog answers for Llanowar Elves. */
const FRENCH_LLANOWAR = aScryfallCard({
  name: "Llanowar Elves",
  lang: "fr",
  printed_name: "Elfes de Llanowar",
});

/** Ezuri and eleven cards: two creatures, nine lands. */
function elvesDeck(deck: Partial<Deck> = {}): Deck {
  return aDeck({
    id: "deck-1",
    commander: EZURI,
    cards: [LLANOWAR, PRIEST, CRADLE, FORESTS],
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

/** Opens `deck` in the editor, grouped by type. */
function openEditor(deck: Deck, locale: TestLocale = "en") {
  return renderWithProviders(<Editor deck={deck} />, { locale });
}

/** Opens the filter's fields and waits for their code. */
async function openFilter(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole("button", { name: "Find a card" }));
  return screen.findByRole("searchbox", { name: "Name, type or rules text" });
}

/** The names of the main deck cards the editor shows, by their remove buttons. */
function shownCards(): readonly string[] {
  return screen
    .queryAllByRole("button", {
      name: /^Remove (?!a copy|Ezuri|commander|the filter)/,
    })
    .map((button) => button.getAttribute("aria-label") ?? "")
    .map((label) => label.replace("Remove ", ""));
}

/** The line that heads a group, button or not. */
function headingOf(label: string): HTMLElement | null {
  return screen.getByText(label, { selector: "span" }).parentElement;
}

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode: "list" },
    true
  );
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("the in-deck filter", () => {
  const server = setupMsw(
    http.get("/api/cache/search", () =>
      HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
    )
  );

  it("shows only the cards that hold the typed words, and says how many", async () => {
    openEditor(elvesDeck());

    await userEvent.type(await openFilter(), "druid");

    expect(shownCards()).toEqual(["Llanowar Elves", "Priest of Titania"]);
    expect(screen.getByText("Showing 2 of 12")).toBeInTheDocument();
  });

  it("opens a folded group that holds a match, and folds it again once the filter is off", async () => {
    openEditor(elvesDeck());
    await userEvent.click(screen.getByRole("button", { name: /^Creatures/ }));

    const field = await openFilter();
    await userEvent.type(field, "druid");
    expect(shownCards()).toEqual(["Llanowar Elves", "Priest of Titania"]);

    await userEvent.clear(field);
    expect(shownCards()).toEqual(["Forest", "Gaea's Cradle"]);
  });

  it("heads each group with its matches out of all its cards, and offers no fold", async () => {
    openEditor(elvesDeck());

    await userEvent.type(await openFilter(), "gaea");

    expect(headingOf("Lands")).toHaveTextContent(/^Lands1 of 9/);
    expect(
      screen.queryByRole("button", { name: /^Lands/ })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Collapse all" })
    ).not.toBeInTheDocument();
  });

  it("picks a category, a type, a mana value, a color or the Game Changers", async () => {
    openEditor(
      elvesDeck({ cards: [LLANOWAR, PRIEST, CRADLE, FORESTS, SOL_RING] })
    );
    await openFilter();
    const pick = (label: string, value: string) =>
      userEvent.selectOptions(
        screen.getByRole("combobox", { name: label }),
        value
      );

    await pick("Category", "Lands");
    expect(shownCards()).toEqual(["Forest", "Gaea's Cradle"]);
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Game Changers only" })
    );
    expect(shownCards()).toEqual(["Gaea's Cradle"]);
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Game Changers only" })
    );
    await pick("Category", "Any category");

    await pick("Type", "Artifact");
    expect(shownCards()).toEqual(["Sol Ring"]);
    await pick("Type", "Any type");

    await pick("Mana value", "2");
    expect(shownCards()).toEqual(["Priest of Titania"]);
    await pick("Mana value", "Any mana value");

    await pick("Color", "Colorless");
    expect(shownCards()).toEqual(["Sol Ring"]);
  });

  it("names each active filter on a chip that removes it, and clears them all at once", async () => {
    openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "add");
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Category" }),
      "Creatures"
    );
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Game Changers only" })
    );
    expect(shownCards()).toEqual([]);

    await userEvent.click(
      screen.getByRole("button", {
        name: "Remove the filter Game Changers only",
      })
    );
    expect(shownCards()).toEqual(["Llanowar Elves", "Priest of Titania"]);
    await userEvent.click(
      screen.getByRole("button", {
        name: "Remove the filter Category: Creatures",
      })
    );
    expect(shownCards()).toHaveLength(4);
    expect(
      screen.getByRole("button", { name: "Remove the filter “add”" })
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Remove the filter/ })
    ).not.toBeInTheDocument();
  });

  it("keeps the chips and the count on screen when the fields are closed", async () => {
    openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "druid");

    await userEvent.click(screen.getByRole("button", { name: "Find a card" }));

    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(shownCards()).toEqual(["Llanowar Elves", "Priest of Titania"]);
    expect(screen.getByText("Showing 2 of 12")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Remove the filter “druid”" })
    ).toBeInTheDocument();
  });

  it("says when no card matches", async () => {
    openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "counterspell");

    expect(
      screen.getByText("No card in the main deck matches the filters.")
    ).toBeInTheDocument();
    expect(screen.getByText("Showing 0 of 12")).toBeInTheDocument();
  });

  it("moves the focus to the text field when it opens, and back to the button when a chip goes", async () => {
    openEditor(elvesDeck());

    expect(await openFilter()).toHaveFocus();

    await userEvent.keyboard("druid");
    await userEvent.click(
      screen.getByRole("button", { name: "Remove the filter “druid”" })
    );
    expect(screen.getByRole("button", { name: "Find a card" })).toHaveFocus();
  });

  it("says so when a card added to the deck is hidden by the filter", async () => {
    const view = openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "druid");
    expect(screen.queryByText(/is now in the deck/)).not.toBeInTheDocument();

    const deck = elvesDeck();
    view.rerender(
      <Editor deck={{ ...deck, cards: [...deck.cards, SOL_RING] }} />
    );

    expect(
      screen.getByText("Sol Ring is now in the deck, but the filters hide it.")
    ).toBeInTheDocument();
  });

  it("shows a deck opened next in full", async () => {
    const view = openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "druid");

    view.rerender(<Editor deck={elvesDeck({ id: "deck-2" })} />);

    expect(shownCards()).toHaveLength(4);
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("finds a card by the French name on its row, in a bar in French", async () => {
    server.use(
      http.get("/api/cache/search", () =>
        HttpResponse.json({
          hit: true,
          data: {
            ...EMPTY_SEARCH_RESPONSE,
            total_cards: 1,
            data: [FRENCH_LLANOWAR],
          },
        })
      )
    );
    const view = openEditor(elvesDeck(), "fr");
    await screen.findByText("Elfes de Llanowar");

    await userEvent.click(
      screen.getByRole("button", { name: "Trouver une carte" })
    );
    await userEvent.type(
      await screen.findByRole("searchbox", {
        name: "Nom, type ou texte de règles",
      }),
      "elfes"
    );

    expect(screen.getByText("Elfes de Llanowar")).toBeInTheDocument();
    expect(screen.getByText("1 carte sur 12")).toBeInTheDocument();

    await userEvent.type(screen.getByRole("searchbox"), " introuvable");
    view.rerender(
      <Editor
        deck={elvesDeck({
          cards: [{ ...LLANOWAR, quantity: 2 }, PRIEST, CRADLE, FORESTS],
        })}
      />
    );
    expect(
      screen.getByText(
        "Elfes de Llanowar est maintenant dans le deck, mais les filtres la masquent."
      )
    ).toBeInTheDocument();
  });

  it("offers no filter on a deck without cards", () => {
    openEditor(aDeck({ id: "deck-1" }));

    expect(
      screen.queryByRole("button", { name: "Find a card" })
    ).not.toBeInTheDocument();
  });

  it("leaves the deck's own figures alone: the Main tab's count and a group's price", async () => {
    openEditor(
      elvesDeck({
        cards: [
          { ...LLANOWAR, price: 1 },
          { ...PRIEST, price: 20 },
        ],
      })
    );

    await userEvent.type(await openFilter(), "titania");

    expect(shownCards()).toEqual(["Priest of Titania"]);
    expect(
      screen.getByRole("button", { name: /^Main \(3\)/ })
    ).toBeInTheDocument();
    expect(headingOf("Creatures")).toHaveTextContent(/1 of 2.*21/);
  });

  it("filters the grid's groups as it does the list's", async () => {
    useDeckViewPreferencesStore.setState({ viewMode: "grid" });
    openEditor(elvesDeck());

    await userEvent.type(await openFilter(), "priest");

    expect(shownCards()).toEqual(["Priest of Titania"]);
    expect(headingOf("Creatures")).toHaveTextContent(/^Creatures1 of 2/);
  });

  it("counts the commander it finds, and does not say then that no card matches", async () => {
    openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "ezuri");

    expect(shownCards()).toEqual([]);
    expect(screen.getByText("Showing 1 of 12")).toBeInTheDocument();
    expect(screen.queryByText(/^No card in/)).not.toBeInTheDocument();
  });

  it("keeps the filter, shown closed, across a visit to another zone", async () => {
    openEditor(elvesDeck());
    await userEvent.type(await openFilter(), "druid");
    await userEvent.click(screen.getByRole("button", { name: "Find a card" }));

    await userEvent.click(screen.getByRole("button", { name: /^Sideboard/ }));
    expect(screen.queryByText("Showing 2 of 12")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Main/ }));
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();

    expect(screen.getByText("Showing 2 of 12")).toBeInTheDocument();
    expect(shownCards()).toEqual(["Llanowar Elves", "Priest of Titania"]);
  });

  it("folds the lists behind one button on a phone, so that the cards stay in view", async () => {
    openEditor(elvesDeck());
    await openFilter();
    const values = screen.getByRole("group", { name: "More filters" });
    const more = screen.getByRole("button", { name: "More filters" });
    expect(more).toHaveClass("sm:hidden");
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(values).toHaveClass("max-sm:hidden");

    await userEvent.click(more);

    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(values).not.toHaveClass("max-sm:hidden");
  });

  it("closes from the bar itself on a phone, where the sort and group buttons never show", async () => {
    openEditor(elvesDeck());
    const toggle = screen.getByRole("button", { name: "Find a card" });
    const toolbar = screen.getByRole("button", { name: "By CMC" });
    expect(toolbar.closest(".max-sm\\:hidden")).toContainElement(toggle);
    await openFilter();

    const close = screen.getByRole("button", { name: "Close the filters" });
    expect(close).toHaveClass("sm:hidden");
    await userEvent.click(close);

    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(toolbar.closest(".max-sm\\:hidden")).toContainElement(toggle);
    expect(toggle).toHaveFocus();
  });
});
