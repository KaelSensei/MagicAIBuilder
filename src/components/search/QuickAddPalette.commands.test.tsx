/**
 * Quick add lists the builder's commands and runs them (I-37 slice 22), and
 * adds to the zone on screen (slice 23).
 *
 * Sociable: the palette, the shortcut registry, the UI store and the deck store
 * are real; the page's part is handed in, as the host does. The wiring to the
 * real page is in `page.quick-add.test.tsx`.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderInBuilder } from "@/components/search/testing/render-in-builder";
import type { BuilderCommandContext } from "@/components/search/useBuilderCommands";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckZone } from "@/lib/deck/types";
import type { QuickAddReading } from "@/lib/search/quick-add-query";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { BUILDER_SHORTCUTS } from "@/lib/ui/builder-shortcuts";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import { useShortcutPreferencesStore } from "@/lib/ui/shortcut-preferences";
import { useUIStore } from "@/lib/ui/store";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { TestLocale } from "@/test/render";
import { setScreenWidth } from "@/test/screen-width";
import { QuickAddPalette, type QuickAddPhase } from "./QuickAddPalette";

const UNDO_CARD = aScryfallCard({ id: "undo-card", name: "Undo" });
const SOL_RING = aScryfallCard({ id: "sol", name: "Sol Ring" });

const onAdd = vi.fn(async () => true);
const builder = {
  searchText: "",
  searchResults: [],
  onAddResult: vi.fn(),
  onOpenSearch: vi.fn(),
  onShowDeck: vi.fn(),
} satisfies BuilderCommandContext;

interface PaletteCase {
  readonly cards?: readonly ScryfallCard[];
  readonly phase?: QuickAddPhase;
  readonly reading?: QuickAddReading;
  readonly zone?: DeckZone;
  readonly page?: Partial<BuilderCommandContext>;
}

/** A button that opens the palette, as the toolbar's does. */
function Palette({
  cards = [],
  phase = cards.length > 0 ? "results" : "empty",
  reading = "name",
  zone = "main",
  page,
}: PaletteCase) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Opener
      </button>
      <QuickAddPalette
        open={open}
        onOpenChange={setOpen}
        text={text}
        onTextChange={setText}
        reading={reading}
        onReadingChange={vi.fn()}
        scope={{ legality: "commander", identityClause: "" }}
        cards={cards}
        phase={text === "" ? "idle" : phase}
        onAdd={onAdd}
        zone={zone}
        builder={{ ...builder, ...page }}
      />
    </>
  );
}

/** Opens the palette from its button and types a line in it. */
async function openWith(
  line: string,
  palette: PaletteCase = {},
  locale?: TestLocale
) {
  const user = userEvent.setup();
  renderInBuilder(<Palette {...palette} />, { locale });
  await user.click(screen.getByRole("button", { name: "Opener" }));
  if (line !== "") await user.type(screen.getByRole("combobox"), line);
  return user;
}

/** The commands listed, by their accessible text. */
function commands(group = "Commands"): readonly HTMLElement[] {
  const list = screen.queryByRole("group", { name: group });
  return list ? within(list).getAllByRole("option") : [];
}

const highlighted = () => screen.queryByRole("option", { selected: true });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  // jsdom lays nothing out, so it has no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  useDeckStore.setState({ activeDeckId: "deck-a" });
  useUIStore.setState(useUIStore.getInitialState(), true);
  useShortcutPreferencesStore.getState().setSingleKeyShortcutsEnabled(true);
});

describe("the list of commands", () => {
  it("holds, over an empty line, every shortcut but quick add itself and the arrows, each with its key", async () => {
    await openWith("");

    expect(commands()).toHaveLength(BUILDER_SHORTCUTS.length - 2);
    expect(
      commands().map((row) => row.querySelector("kbd")?.textContent)
    ).toEqual([
      "/",
      "Enter",
      "Esc",
      "?",
      "Ctrl+Z",
      "Ctrl+S",
      "Ctrl+E",
      "Ctrl+I",
      "Ctrl+A",
      "P",
    ]);
    expect(highlighted()).toBeNull();
  });

  it("shows the ⌘ keys on macOS", async () => {
    const agent = vi
      .spyOn(window.navigator, "userAgent", "get")
      .mockReturnValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)");
    await openWith("export");
    agent.mockRestore();

    expect(commands()[0]).toHaveTextContent("Export the deck⌘E");
  });

  it("shows no key that the player turned off", async () => {
    useShortcutPreferencesStore.getState().setSingleKeyShortcutsEnabled(false);
    await openWith("");

    const keys = commands().map((row) => row.querySelector("kbd")?.textContent);
    expect(keys.filter((key) => key !== undefined)).toEqual([
      "Ctrl+Z",
      "Ctrl+S",
      "Ctrl+E",
      "Ctrl+I",
      "Ctrl+A",
    ]);
  });

  it("comes after the cards, and lists none for a card's name", async () => {
    const user = await openWith("undo", { cards: [UNDO_CARD] });
    const groups = within(screen.getByRole("listbox")).getAllByRole("group");
    expect(groups).toEqual([
      screen.getByRole("group", { name: "Cards" }),
      screen.getByRole("group", { name: "Commands" }),
    ]);
    expect(screen.getByText("1 card, 1 command.")).toBeInTheDocument();

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "sol ring");
    expect(commands()).toEqual([]);
  });

  it("is empty for a line of rules text", async () => {
    await openWith("export", { reading: "oracle" });
    expect(commands()).toEqual([]);
  });

  it("finds a command in French, without its accents or by another word", async () => {
    const user = await openWith("selectionner", {}, "fr");
    expect(commands("Actions")).toHaveLength(1);
    expect(commands("Actions")[0]).toHaveTextContent(
      "Sélectionner toutes les cartes du deck principal"
    );

    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "sauvegarder");
    expect(commands("Actions")[0]).toHaveTextContent(
      "Enregistrer le deck maintenant"
    );
  });

  it("gives every command a 44 px target on touch", async () => {
    await openWith("");
    for (const row of commands()) {
      expect(row).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    }
  });
});

describe("running a command", () => {
  it("closes the palette, gives the focus back, then runs it", async () => {
    let focusedAtRun: Element | null = null;
    const stop = useUIStore.subscribe(() => {
      focusedAtRun = document.activeElement;
    });
    const user = await openWith("export");

    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("combobox")).toHaveAttribute(
      "aria-activedescendant",
      highlighted()?.id
    );
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(useUIStore.getState().showExportModal).toBe(true)
    );
    stop();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(focusedAtRun).toBe(screen.getByRole("button", { name: "Opener" }));
  });

  it("never happens on Enter alone, even when no card answers", async () => {
    const user = await openWith("export");
    await user.keyboard("{Enter}");

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(useUIStore.getState().showExportModal).toBe(false);
  });

  it("leaves Enter to the card of the same name", async () => {
    const undo = vi.fn();
    useDeckStore.setState({ undo });
    const user = await openWith("undo", { cards: [UNDO_CARD] });
    await user.keyboard("{Enter}");

    expect(onAdd).toHaveBeenCalledWith(UNDO_CARD, "main");
    expect(undo).not.toHaveBeenCalled();
  });

  it("keeps Shift+Enter and Alt+Enter for cards", async () => {
    const user = await openWith("export");
    await user.keyboard(
      "{ArrowDown}{Shift>}{Enter}{/Shift}{Alt>}{Enter}{/Alt}"
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("does nothing when it cannot act, and says why", async () => {
    const undo = vi.fn();
    useDeckStore.setState({ undo });
    const user = await openWith("undo");
    const [row] = commands();
    expect(row).toHaveAttribute("aria-disabled", "true");
    expect(row).toHaveTextContent("Nothing to undo");

    await user.keyboard("{ArrowDown}{Enter}");
    if (row) await user.click(row);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(undo).not.toHaveBeenCalled();
  });

  it.each([
    ["Go to the card search", () => builder.onOpenSearch],
    ["Add the first or selected search result", () => builder.onAddResult],
  ])("runs %s through the page", async (name, action) => {
    const user = await openWith("", { page: { searchResults: [SOL_RING] } });
    await user.click(screen.getByRole("option", { name: new RegExp(name) }));

    await waitFor(() => expect(action()).toHaveBeenCalledTimes(1));
  });

  it("clears the card search, shows the shortcuts and opens the import", async () => {
    const user = await openWith("", { page: { searchText: "elf" } });
    const press = async (name: RegExp) => {
      await user.click(screen.getByRole("option", { name }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    };

    await press(/Clear the card search/);
    await waitFor(() =>
      expect(useUIStore.getState().searchClearSignal).toBe(1)
    );
    await user.click(screen.getByRole("button", { name: "Opener" }));
    await press(/Show the keyboard shortcuts/);
    await waitFor(() =>
      expect(useUIStore.getState().showKeyboardModal).toBe(true)
    );
    await user.click(screen.getByRole("button", { name: "Opener" }));
    await press(/Import a deck/);
    await waitFor(() =>
      expect(useUIStore.getState().showImportModal).toBe(true)
    );
  });

  it("saves a deck of the account, not the one kept in this browser", async () => {
    const forceSave = vi.fn();
    useDeckStore.setState({ forceSave });
    const user = await openWith("save");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(forceSave).toHaveBeenCalledTimes(1));

    useDeckStore.setState({ activeDeckId: "guest" });
    await user.click(screen.getByRole("button", { name: "Opener" }));
    expect(commands()[0]).toHaveTextContent(
      "This deck is kept in your browser as you go"
    );
  });

  it("shows the deck and selects its cards", async () => {
    const selectAll = vi.fn();
    useUIStore.getState().setSelectAllCards(selectAll);
    const user = await openWith("select every");
    await user.keyboard("{ArrowDown}{Enter}");

    await waitFor(() => expect(selectAll).toHaveBeenCalledTimes(1));
    expect(builder.onShowDeck).toHaveBeenCalledTimes(1);
  });

  it("opens the card panel, and closes it at the next run", async () => {
    const isOpen = () =>
      useBuilderPanelsPreferencesStore.getState().isCardPanelOpen;
    const user = await openWith("card panel");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(isOpen()).toBe(true));

    await user.click(screen.getByRole("button", { name: "Opener" }));
    await user.click(screen.getByRole("option", { name: /card panel/ }));
    await waitFor(() => expect(isOpen()).toBe(false));
  });

  it("says that the card panel needs a wider window under 1024 px", async () => {
    setScreenWidth(1023);
    await openWith("card panel");
    expect(commands()[0]).toHaveAttribute("aria-disabled", "true");
    expect(commands()[0]).toHaveTextContent(
      "The card panel needs a wider window"
    );
  });
});

describe("the zone on screen", () => {
  it.each([
    ["sideboard", "Sideboard", /^Enter adds to the sideboard\./],
    ["maybeboard", "Considering", /^Enter adds to considering\./],
  ] as const)("Enter and a press add to %s", async (zone, label, hint) => {
    const user = await openWith("sol", { cards: [SOL_RING], zone });
    expect(screen.getByText(hint)).toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(onAdd).toHaveBeenLastCalledWith(SOL_RING, zone);
    expect(screen.getByRole("status")).toHaveTextContent(
      `Added Sol Ring to ${label}.`
    );
    await user.click(screen.getByRole("option", { name: /Sol Ring/ }));
    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(onAdd).toHaveBeenLastCalledWith(SOL_RING, zone);
  });
});

describe("opening the palette again", () => {
  it.each([
    ["ran", "{Enter}"],
    ["left highlighted", "{Escape}"],
  ])("Enter does not run the command it %s before", async (_what, close) => {
    const undo = vi.fn();
    useDeckStore.setState({
      undo,
      undoStack: [
        {
          type: "ADD_CARD",
          deckId: "deck-a",
          card: aDeckCard({ name: "Sol Ring" }),
        },
      ],
    });
    const user = await openWith("undo");
    await user.keyboard(`{ArrowDown}${close}`);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    undo.mockClear();

    await user.click(screen.getByRole("button", { name: "Opener" }));
    expect(highlighted()).toBeNull();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(undo).not.toHaveBeenCalled();
  });
});
