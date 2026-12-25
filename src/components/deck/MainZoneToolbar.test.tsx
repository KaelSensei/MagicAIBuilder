/**
 * The main zone's toolbar while the code of the in-deck filter or of the
 * selection bar is on its way, or when it fails to load (I-71 slice 7). The
 * code is a dynamic `import()` the test settles by hand (`controlledImport`).
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMainDeckSelection } from "@/hooks/useMainDeckSelection";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { NO_DECK_FILTER } from "@/lib/deck/deck-view-filter";
import { tallyZones } from "@/lib/deck/zone-tally";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { DeckFilterBar } from "./DeckFilterBar";
import { MainSelectionBar } from "./MainSelectionBar";
import { MainZoneToolbar } from "./MainZoneToolbar";

const CARDS = [aDeckCard()];

/** The toolbar of a one-card deck, with the code the test passes. */
function Toolbar(
  code: Pick<ComponentProps<typeof MainZoneToolbar>, "code" | "selectionCode">
) {
  const selection = useMainDeckSelection(
    "deck-1",
    [{ key: "all", cards: CARDS }],
    true
  );
  const displayButtonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={displayButtonRef} type="button">
        Deck view
      </button>
      <MainZoneToolbar
        display={{
          isOpen: false,
          onClose: vi.fn(),
          buttonRef: displayButtonRef,
        }}
        deckId="deck-1"
        groupKeys={["all"]}
        zone="main"
        cards={CARDS}
        format="commander"
        filter={NO_DECK_FILTER}
        onFilterChange={vi.fn()}
        takeFocusRequest={() => false}
        hasCards
        shownCards={CARDS}
        tally={tallyZones(CARDS, [], () => true)}
        hiddenAdditions={[]}
        onOpenZone={vi.fn()}
        selection={selection}
        {...code}
      />
    </>
  );
}

/** Renders the toolbar with code that waits for the test. */
function renderToolbar() {
  const code = controlledImport<typeof DeckFilterBar>();
  renderWithProviders(
    <Toolbar code={onDemandPart("DeckFilterBar", code.importCode)} />
  );
  return code.calls;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("MainZoneToolbar", () => {
  // I-37: beside both side panels the words took a second row from the cards. jsdom applies no
  // style, so this reads the classes; `e2e/deck-editor-visual.spec.ts` measures the row.
  it.each(["Find a card", "Select several", "Collapse all"])(
    "keeps %s as a name and a tooltip where a mouse can rest and the bar is too narrow for its words",
    (name) => {
      renderToolbar();

      const button = screen.getByRole("button", { name });

      const words = within(button).getByText(name);
      expect(words).toHaveClass(
        "lg:@max-[68rem]:[@media(hover:hover)]:sr-only"
      );
      // A touch screen shows no tooltip, so there the words stay in sight.
      expect(words).not.toHaveClass("lg:@max-[68rem]:sr-only");
      expect(within(button).getByTitle(name)).toBeInTheDocument();
      expect(button).not.toHaveAccessibleDescription();
      expect(button.closest(".\\@container")).not.toBeNull();
    }
  );

  it("says that the filter could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderToolbar();
    await userEvent.click(screen.getByRole("button", { name: "Find a card" }));

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(DeckFilterBar));
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each(["Select several", "Deck view"])(
    "gives the focus waiting on %s to the selection bar once it is there",
    async (waitsOn) => {
      const code = controlledImport<typeof MainSelectionBar>();
      renderWithProviders(
        <Toolbar
          selectionCode={onDemandPart("MainSelectionBar", code.importCode)}
        />
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Select several" })
      );
      // On a phone the closed sheet has given the focus back to its button.
      act(() => screen.getByRole("button", { name: waitsOn }).focus());

      await act(async () => code.calls[0].resolve(MainSelectionBar));

      expect(screen.getByRole("button", { name: "Select all" })).toHaveFocus();
    }
  );

  it("says that the selection bar could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const code = controlledImport<typeof MainSelectionBar>();
    renderWithProviders(
      <Toolbar
        selectionCode={onDemandPart("MainSelectionBar", code.importCode)}
      />
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Select several" })
    );

    await act(async () => code.calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => code.calls[1].resolve(MainSelectionBar));
    expect(
      screen.getByRole("region", { name: "Selected cards" })
    ).toBeInTheDocument();
  });
});
