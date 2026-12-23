/**
 * Where the keyboard is once a card left its place in the deck (I-04, WCAG 2.2
 * SC 2.4.3, https://www.w3.org/TR/WCAG22/#focus-order, read 2026-12-23). The
 * button a player pressed to remove or move a card leaves with the card, and
 * the focus fell to the top of the page.
 *
 * Sociable: the real editor, views and stores inside a real `DndContext`; the
 * fake deck API answers the saves.
 */
import { DndContext } from "@dnd-kit/core";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { EMPTY_SEARCH_RESPONSE } from "@/lib/scryfall/types";
import {
  useDeckViewPreferencesStore,
  type DeckViewMode,
} from "@/lib/ui/deck-view-preferences";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { DeckEditor } from "./DeckEditor";
import { secondaryZoneCode } from "./SecondaryZoneContentSlot";
import { stacksViewCode } from "./StacksViewSlot";

setupMsw(
  ...deckApiHandlers(createInMemoryDeckApi()),
  http.get("/api/cache/search", () =>
    HttpResponse.json({ hit: true, data: EMPTY_SEARCH_RESPONSE })
  )
);

/** A main deck row whose id is its name. */
function row(name: string, overrides: Partial<DeckCard> = {}): DeckCard {
  return aDeckCard({
    id: name,
    name,
    category: "artifact",
    cmc: 1,
    ...overrides,
  });
}

/** Three artifacts, then one creature: the order on screen. */
const CARDS: readonly DeckCard[] = [
  row("Arcane Signet"),
  row("Mind Stone"),
  row("Sol Ring"),
  row("Elvish Mystic", { category: "creature" }),
];

/** The open deck of the store, in the editor, after a control of the page. */
function OpenDeck({ zone }: { readonly zone: "main" | "sideboard" }) {
  const deck = useDeckStore((state) => state.decks["deck-1"]);
  const removeCard = useDeckStore((state) => state.removeCard);
  return (
    <DndContext>
      <button type="button">Elsewhere</button>
      {deck && (
        <DeckEditor
          deck={deck}
          activeZone={zone}
          onRemoveCard={(id) => void removeCard(id)}
        />
      )}
    </DndContext>
  );
}

function open(
  viewMode: DeckViewMode,
  cards: readonly DeckCard[] = CARDS,
  zone: "main" | "sideboard" = "main"
) {
  useDeckViewPreferencesStore.setState(
    { ...useDeckViewPreferencesStore.getInitialState(), viewMode },
    true
  );
  useDeckStore.setState(
    {
      ...useDeckStore.getInitialState(),
      decks: { "deck-1": aDeck({ cards: [...cards] }) },
      activeDeckId: "deck-1",
    },
    true
  );
  renderWithProviders(<OpenDeck zone={zone} />, { session: null });
}

const button = (name: string): HTMLElement =>
  screen.getByRole("button", { name });

/** Presses a button with the keyboard. */
async function pressWithKeyboard(name: string): Promise<void> {
  act(() => button(name).focus());
  await userEvent.keyboard("[Enter]");
}

beforeAll(() => stacksViewCode.load());
beforeAll(() => secondaryZoneCode.load());
beforeEach(() => localStorage.clear());

describe("the focus after a card left its place", () => {
  it("goes to the next card of the grid when one is removed", async () => {
    open("grid");

    await pressWithKeyboard("Remove Mind Stone");

    await waitFor(() =>
      expect(button("Change the printing of Sol Ring")).toHaveFocus()
    );
  });

  it("goes to the card before when the last one of the grid moves away", async () => {
    open("grid");

    await pressWithKeyboard("Move Elvish Mystic to Sideboard");

    await waitFor(() =>
      expect(button("Change the printing of Sol Ring")).toHaveFocus()
    );
  });

  it("goes to the next card of the stacks when one is removed", async () => {
    open("stacks");
    await userEvent.click(button("Actions for Mind Stone"));

    await pressWithKeyboard("Remove Mind Stone");

    await waitFor(() => expect(button("1 Sol Ring")).toHaveFocus());
  });

  it("goes to the next row of the list when one is removed", async () => {
    open("list");

    await pressWithKeyboard("Remove Mind Stone");

    await waitFor(() =>
      expect(
        screen.getByLabelText("Change category for Sol Ring", {
          selector: "summary",
        })
      ).toHaveFocus()
    );
  });

  it("goes to the next card of the sideboard when one moves to the main deck", async () => {
    open(
      "grid",
      CARDS.map((card) => ({ ...card, zone: "sideboard" })),
      "sideboard"
    );

    await pressWithKeyboard("Move Arcane Signet to Main Deck");

    await waitFor(() => expect(button("Select Mind Stone")).toHaveFocus());
  });

  it("follows a card its new category puts in another group", async () => {
    open("grid");
    const category = () => screen.getByRole("combobox", { name: /Mind Stone/ });
    act(() => category().focus());

    await userEvent.selectOptions(category(), "ramp");

    await waitFor(() => expect(category()).toHaveFocus());
    expect(category()).toHaveValue("ramp");
  });

  it("goes to the card list itself when its last card leaves", async () => {
    open("grid", [row("Sol Ring")]);

    await pressWithKeyboard("Remove Sol Ring");

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Remove Sol Ring" })
      ).toBeNull()
    );
    expect(document.body).not.toHaveFocus();
    expect(document.activeElement).toHaveAttribute("tabindex", "-1");
  });

  it("stays where the player went before the card left", async () => {
    open("grid");
    act(() => button("Remove Mind Stone").focus());
    act(() => button("Elsewhere").focus());

    await act(() => useDeckStore.getState().removeCard("Mind Stone"));

    expect(button("Elsewhere")).toHaveFocus();
  });
});
