/**
 * The main zone's toolbar while the in-deck filter's code is on its way, or
 * when it fails to load (I-71 slice 7). The code is a dynamic `import()` the
 * test settles by hand (`controlledImport`).
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMainDeckSelection } from "@/hooks/useMainDeckSelection";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { NO_DECK_FILTER } from "@/lib/deck/deck-view-filter";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { DeckFilterBar } from "./DeckFilterBar";
import { MainZoneToolbar } from "./MainZoneToolbar";

const CARDS = [aDeckCard()];

/** The toolbar of a one-card deck, with the filter's code the test passes. */
function Toolbar({ code }: Pick<ComponentProps<typeof MainZoneToolbar>, "code">) {
  const selection = useMainDeckSelection("deck-1", [
    { key: "all", cards: CARDS },
  ]);
  return (
    <MainZoneToolbar
      deckId="deck-1"
      groupKeys={[]}
      cards={CARDS}
      filter={NO_DECK_FILTER}
      onFilterChange={vi.fn()}
      shownCards={CARDS}
      shownCopies={1}
      totalCopies={1}
      hiddenAdditions={[]}
      selection={selection}
      code={code}
    />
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
});
