/**
 * The bar under a phone's thumb in the builder (I-37 requirement 11.1): Search,
 * Quick add, Layout, Undo and More, and Deck in Layout's place while another
 * panel hides the deck.
 *
 * Sociable: the real deck store holds the undo history. jsdom applies no style,
 * so sizes are read from the classes; `e2e/phone/builder-toolbar.authed.spec.ts`
 * measures the bar.
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuilderMobilePanel } from "@/components/builder/panel-layout";
import { useDeckStore } from "@/lib/deck/store";
import { renderWithIntl, type TestLocale } from "@/test/render-with-intl";
import { BuilderPhoneToolbar } from "./BuilderPhoneToolbar";

const onQuickAdd = vi.fn();
const onLayout = vi.fn();
const onMore = vi.fn();

function Toolbar({ start }: { readonly start: BuilderMobilePanel }) {
  const [panel, setPanel] = useState(start);
  const layoutButtonRef = useRef<HTMLButtonElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  return (
    <BuilderPhoneToolbar
      activePanel={panel}
      onShowPanel={setPanel}
      onQuickAdd={onQuickAdd}
      onLayout={onLayout}
      onMore={onMore}
      layoutButtonRef={layoutButtonRef}
      moreButtonRef={moreButtonRef}
    />
  );
}

function openToolbar(
  start: BuilderMobilePanel = "deck",
  locale: TestLocale = "en"
) {
  renderWithIntl(<Toolbar start={start} />, { locale });
}

const button = (name: string) => screen.getByRole("button", { name });
const names = () =>
  screen.getAllByRole("button").map(({ textContent }) => textContent);

beforeEach(() => {
  vi.clearAllMocks();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("BuilderPhoneToolbar", () => {
  it("offers its five actions in the reader's language", () => {
    openToolbar("deck", "fr");

    expect(names()).toEqual([
      "Recherche",
      "Ajout rapide",
      "Affichage",
      "Annuler",
      "Plus",
    ]);
    expect(
      screen.getByRole("group", { name: "Barre du deck" })
    ).toBeInTheDocument();
  });

  it("opens the search, says it is on screen, and leads back to the deck in one press", async () => {
    openToolbar();
    expect(button("Search")).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(button("Search"));

    expect(button("Search")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Search on screen");

    await userEvent.click(button("Deck"));

    expect(button("Search")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("status")).toHaveTextContent("Deck on screen");
    expect(button("Layout")).toHaveFocus();
    expect(onLayout).not.toHaveBeenCalled();
  });

  it("closes the search when its button is pressed again", async () => {
    openToolbar("search");

    await userEvent.click(button("Search"));

    expect(screen.getByRole("status")).toHaveTextContent("Deck on screen");
  });

  it("leads from the statistics to the deck, or straight to the search", async () => {
    openToolbar("stats");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Statistics on screen"
    );
    expect(button("Deck")).toBeInTheDocument();

    await userEvent.click(button("Search"));

    expect(screen.getByRole("status")).toHaveTextContent("Search on screen");
  });

  it("opens quick add, the deck's display and the other actions", async () => {
    openToolbar();

    await userEvent.click(button("Quick add"));
    await userEvent.click(button("Layout"));
    await userEvent.click(button("More"));

    for (const open of [onQuickAdd, onLayout, onMore]) {
      expect(open).toHaveBeenCalledTimes(1);
    }
    for (const name of ["Quick add", "Layout", "More"]) {
      expect(button(name)).toHaveAttribute("aria-haspopup", "dialog");
      expect(button(name)).not.toHaveAttribute("aria-pressed");
    }
  });

  it("says that there is nothing to undo, and does nothing when pressed", async () => {
    const undo = vi.fn(() => Promise.resolve());
    useDeckStore.setState({ undo });
    openToolbar();

    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
    expect(button("Undo")).toHaveAccessibleDescription("Nothing to undo");
    await userEvent.click(button("Undo"));

    expect(undo).not.toHaveBeenCalled();
  });

  it("undoes the last change, and keeps the focus once none is left", async () => {
    const undo = vi.fn(() => {
      useDeckStore.setState({ undoStack: [] });
      return Promise.resolve();
    });
    openToolbar();
    act(() =>
      useDeckStore.setState({
        undo,
        undoStack: [
          {
            type: "MOVE_ZONE",
            deckId: "deck-1",
            cardId: "sol",
            from: "main",
            to: "sideboard",
          },
        ],
      })
    );
    expect(button("Undo")).not.toHaveAttribute("aria-disabled", "true");
    expect(button("Undo")).toHaveAccessibleDescription("");

    await userEvent.click(button("Undo"));

    expect(undo).toHaveBeenCalledTimes(1);
    expect(button("Undo")).toHaveAttribute("aria-disabled", "true");
    expect(button("Undo")).toHaveFocus();
  });

  // Design audit S3 and I-40 requirement 2.1: 48 px targets, on a line of their
  // own; the summary bar under it is the one at the screen's edge.
  it("keeps 48 px targets in a line that covers nothing, on a phone only", () => {
    openToolbar("search");

    for (const target of screen.getAllByRole("button")) {
      expect(target).toHaveClass("min-h-12", "min-w-0", "flex-1");
    }
    expect(button("Search")).toHaveClass("before:h-0.5");
    expect(button("Undo")).not.toHaveClass("before:h-0.5");
    const bar = screen.getByRole("group", { name: "Deck toolbar" });
    expect(bar).toHaveClass("shrink-0", "md:hidden");
    expect(bar.className).not.toMatch(/absolute|fixed|sticky|safe-/);
  });

  // From 640 px up the same controls are above the cards.
  it("leaves Layout to phones under 640 px, and Deck to every phone", async () => {
    openToolbar();
    expect(button("Layout")).toHaveClass("sm:hidden");

    await userEvent.click(button("Search"));

    expect(button("Deck")).not.toHaveClass("sm:hidden");
  });
});
