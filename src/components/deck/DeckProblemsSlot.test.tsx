/**
 * The deck's problems, loaded on demand (I-42 slice 2): what stands in their place while their code
 * loads, and when it fails to. The code is a dynamic `import()` the test lands or fails by hand
 * (`controlledImport`); the component it lands is the real one, on a guest deck, so nothing asks
 * the server.
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { DeckProblems } from "./DeckProblems";
import { DeckProblemsSlot } from "./DeckProblemsSlot";

/** Renders the slot for a deck with a banned card, with code that waits for the test. */
function renderSlot(deck: Partial<Deck>) {
  const code = controlledImport<typeof DeckProblems>();
  renderWithProviders(
    <DeckProblemsSlot
      deck={aDeck(deck)}
      stats={{
        bannedCards: ["Mana Crypt"],
        colorIdentityViolations: [],
        commanderRuleIssues: [],
      }}
      isSaving={false}
      code={onDemandPart("DeckProblems", code.importCode)}
    />
  );
  return code.calls;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DeckProblemsSlot", () => {
  it("holds the check's row while the code of a saved deck's problems loads", () => {
    renderSlot({ cardRowCount: 3 });

    expect(screen.getByText("Checking card legality…")).toBeInTheDocument();
  });

  it.each<[string, Partial<Deck>]>([
    ["a guest deck", { id: GUEST_DECK_ID, cardRowCount: 3 }],
    ["a deck with no card", { cardRowCount: 0 }],
  ])(
    "holds no row for %s, which the server is not asked about",
    (_deck, deck) => {
      renderSlot(deck);

      expect(
        screen.queryByText("Checking card legality…")
      ).not.toBeInTheDocument();
    }
  );

  it("says in their place that they could not load, and Try again loads them", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const calls = renderSlot({ id: GUEST_DECK_ID });

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This could not load. Check your connection and try again, or reload the page."
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(DeckProblems));

    expect(screen.getByText("1 banned")).toBeInTheDocument();
  });
});
