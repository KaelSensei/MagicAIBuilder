import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useUIStore } from "@/lib/ui/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { ExportModal } from "./ExportModal";

const NO_RESULTS: ScryfallCard[] = [];
const ignoreCard = (): void => undefined;
const ignoreClose = (): void => undefined;

/** A creature row named after its id, so the exported text tells the rows apart. */
function makeCard(id: string): DeckCard {
  return aDeckCard({
    id,
    scryfallId: id,
    name: `Card ${id}`,
    category: "creature",
    cmc: 1,
    typeLine: "Creature",
  });
}

const DECK: Deck = aDeck({
  name: "Kenrith Goodstuff",
  commander: makeCard("cmd"),
  cards: [makeCard("c1"), makeCard("c2")],
  cardRowCount: 3,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
});

/**
 * The builder's wiring around the export dialog: the UI store opens it, and
 * the page-wide shortcut listener also reacts to Escape.
 */
function BuilderExport() {
  useKeyboardShortcuts({ searchResults: NO_RESULTS, onAddCard: ignoreCard });
  const showExport = useUIStore((s) => s.showExportModal);
  const setShowExport = useUIStore((s) => s.setShowExportModal);
  return (
    <>
      <button type="button" onClick={() => setShowExport(true)}>
        Export
      </button>
      {showExport && (
        <ExportModal deck={DECK} onClose={() => setShowExport(false)} />
      )}
    </>
  );
}

/** Renders the builder's export wiring and opens Export from its button. */
async function openExport() {
  const user = userEvent.setup();
  renderWithProviders(<BuilderExport />);
  const exportTrigger = screen.getByRole("button", { name: "Export" });
  await user.click(exportTrigger);
  return { user, exportTrigger };
}

/** Opens the proxy sheet dialog on top of Export, as the player does. */
async function openProxyOverExport() {
  const { user, exportTrigger } = await openExport();
  const proxyTrigger = screen.getByRole("button", {
    name: /Export Proxy Sheets/,
  });
  await user.click(proxyTrigger);
  return { user, exportTrigger, proxyTrigger };
}

describe("ExportModal", () => {
  beforeEach(() => {
    useUIStore.setState({
      showExportModal: false,
      showKeyboardModal: false,
      showImportModal: false,
    });
  });

  it("is a modal dialog named by its title", async () => {
    await openExport();

    expect(
      screen.getByRole("dialog", { name: "Export Options" })
    ).toBeInTheDocument();
    // Modal: the builder behind leaves the accessibility tree while it is open.
    expect(
      screen.queryByRole("button", { name: "Export" })
    ).not.toBeInTheDocument();
  });

  // A paper deck's Arena notice lists can make the dialog taller than a laptop
  // screen. The dialog is capped to the viewport and its body scrolls under the
  // title bar, so Close and every Copy button stay reachable without Escape.
  it("scrolls its body under the title bar when it is taller than the screen, so Close stays in view", async () => {
    await openExport();

    const dialog = screen.getByRole("dialog", { name: "Export Options" });
    expect(dialog).toHaveClass("flex", "max-h-[90dvh]", "flex-col");
    const body = screen
      .getByRole("textbox", { name: "Deck List (3 cards)" })
      .closest(".overflow-y-auto");
    expect(body).toHaveClass("min-h-0", "flex-1", "overflow-y-auto");
    expect(body).toContainElement(
      screen.getByRole("button", { name: /Export Proxy Sheets/ })
    );
    expect(body).not.toContainElement(
      screen.getByRole("button", { name: "Close" })
    );
  });

  // I-117 requirements 5.1 and 6.1. jsdom applies no media query, so the
  // classes that carry the phone layout are what this test can see.
  it("is a sheet from the bottom edge on a phone, with controls a thumb can press", async () => {
    await openExport();

    const dialog = screen.getByRole("dialog", { name: "Export Options" });
    expect(dialog).toHaveClass("max-sm:self-end", "max-sm:mx-0", "w-full");
    expect(screen.getByRole("button", { name: "Close" })).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11",
      "[@media(pointer:coarse)]:min-w-11"
    );
    expect(
      screen
        .getByRole("button", { name: "Copy for Moxfield" })
        .closest(".overflow-y-auto")
    ).toHaveClass("[@media(pointer:coarse)]:[&_button]:min-h-11");
  });

  // WCAG 2.2 SC 1.3.1 and 4.1.2: the preview is named by its visible
  // heading, so a screen reader announces what the text field holds.
  it("names the read-only preview by its visible deck-list heading", async () => {
    await openExport();

    const preview = screen.getByRole("textbox", {
      name: "Deck List (3 cards)",
    });
    expect(preview).toHaveAttribute("readonly");
  });

  it("names the preview in French", () => {
    renderWithProviders(<ExportModal deck={DECK} onClose={ignoreClose} />, {
      locale: "fr",
    });

    expect(
      screen.getByRole("textbox", { name: "Liste de deck (3 cartes)" })
    ).toHaveAttribute("readonly");
  });

  it("closes only the proxy dialog when Escape is pressed over it", async () => {
    const { user, proxyTrigger } = await openProxyOverExport();
    expect(
      screen.getByRole("dialog", { name: "Export Proxy Sheets" })
    ).toBeInTheDocument();
    const searchClears = useUIStore.getState().searchClearSignal;

    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("dialog", { name: "Export Proxy Sheets" })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Export Options" })
    ).toBeInTheDocument();
    // The page-wide shortcut must not treat the consumed Escape as its own.
    expect(useUIStore.getState().showExportModal).toBe(true);
    expect(useUIStore.getState().searchClearSignal).toBe(searchClears);
    await waitFor(() => expect(proxyTrigger).toHaveFocus());
  });

  it("closes Export on the next Escape and returns focus to the builder's Export button", async () => {
    const { user, exportTrigger } = await openProxyOverExport();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Export Proxy Sheets/ })
      ).toHaveFocus()
    );

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(useUIStore.getState().showExportModal).toBe(false);
    await waitFor(() => expect(exportTrigger).toHaveFocus());
  });
});
