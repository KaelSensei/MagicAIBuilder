/**
 * Selecting several cards of the Sideboard or of Considering, to move or remove
 * them together.
 *
 * Sociable: the real zone, selection bar, rows and deck store; the fake deck
 * API answers the saves.
 */
import { DndContext } from "@dnd-kit/core";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { installFakeDeckClient } from "@/test/fake-deck-client";
import { renderWithProviders } from "@/test/render";
import { SecondaryZoneContent } from "./SecondaryZoneContent";

installFakeDeckClient();

const NAMES = ["Arcane Signet", "Brainstorm", "Counterspell", "Duress"];
const SIDEBOARD: readonly DeckCard[] = NAMES.map((name) =>
  aDeckCard({ id: name, name, zone: "sideboard" })
);

/** The sideboard of the open deck, as the editor passes it. */
function Sideboard() {
  const cards = useDeckStore((state) => state.decks["deck-1"]?.cards ?? []);
  return (
    <DndContext>
      <SecondaryZoneContent
        zone="sideboard"
        format="commander"
        cards={cards.filter((card) => card.zone === "sideboard")}
        viewMode="list"
        gridCols={4}
        onRemoveCard={vi.fn()}
        moveCardToZone={vi.fn()}
      />
    </DndContext>
  );
}

const box = (name: string): HTMLElement =>
  screen.getByRole("button", { name: `Select ${name}` });

/** The names of the ticked cards, in the order of the list. */
function ticked(): readonly string[] {
  return NAMES.filter(
    (name) =>
      screen
        .queryByRole("button", { name: `Select ${name}` })
        ?.getAttribute("aria-pressed") === "true"
  );
}

/** Each card of the deck held by the store, with its zone. */
function zones(): readonly (readonly [string, DeckZone])[] {
  const cards = useDeckStore.getState().decks["deck-1"]?.cards ?? [];
  return cards.map(({ name, zone }) => [name, zone] as const);
}

beforeEach(() => {
  useDeckStore.setState(
    {
      ...useDeckStore.getInitialState(),
      decks: { "deck-1": aDeck({ cards: [...SIDEBOARD] }) },
      activeDeckId: "deck-1",
    },
    true
  );
});

describe("selecting cards of the Sideboard", () => {
  it("ticks and unticks one card at a time, and counts them", async () => {
    renderWithProviders(<Sideboard />);

    await userEvent.click(box("Arcane Signet"));
    await userEvent.click(box("Counterspell"));
    expect(ticked()).toEqual(["Arcane Signet", "Counterspell"]);
    expect(screen.getByText("2 cards selected")).toBeInTheDocument();

    await userEvent.click(box("Arcane Signet"));
    expect(ticked()).toEqual(["Counterspell"]);
  });

  it("ticks every card, then none", async () => {
    renderWithProviders(<Sideboard />);

    await userEvent.click(screen.getByRole("button", { name: "Select all" }));
    expect(ticked()).toEqual(NAMES);

    await userEvent.click(screen.getByRole("button", { name: "Deselect all" }));
    expect(ticked()).toEqual([]);
  });

  it("moves the ticked cards to the main deck", async () => {
    renderWithProviders(<Sideboard />);
    await userEvent.click(box("Brainstorm"));
    await userEvent.click(box("Duress"));

    await userEvent.click(screen.getByRole("button", { name: "→ Main" }));

    await waitFor(() =>
      expect(zones()).toEqual([
        ["Arcane Signet", "sideboard"],
        ["Brainstorm", "main"],
        ["Counterspell", "sideboard"],
        ["Duress", "main"],
      ])
    );
    expect(ticked()).toEqual([]);
  });

  it("removes the ticked cards from the deck", async () => {
    renderWithProviders(<Sideboard />);
    await userEvent.click(box("Brainstorm"));
    await userEvent.click(box("Duress"));

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(zones()).toEqual([
        ["Arcane Signet", "sideboard"],
        ["Counterspell", "sideboard"],
      ])
    );
    expect(screen.queryByText(/selected/)).not.toBeInTheDocument();
  });

  it("ticks a range with Shift, the first card included", async () => {
    renderWithProviders(<Sideboard />);
    await userEvent.click(box("Brainstorm"));

    fireEvent.click(box("Duress"), { shiftKey: true });

    expect(ticked()).toEqual(["Brainstorm", "Counterspell", "Duress"]);
  });

  it("no longer counts a ticked card that left the zone, nor ticks it when it returns", async () => {
    renderWithProviders(<Sideboard />);
    await userEvent.click(box("Brainstorm"));
    await userEvent.click(box("Duress"));
    const { moveCardToZone } = useDeckStore.getState();

    await act(() => moveCardToZone("Duress", "main"));
    expect(screen.getByText("1 card selected")).toBeInTheDocument();

    await act(() => moveCardToZone("Duress", "sideboard"));
    expect(ticked()).toEqual(["Brainstorm"]);
  });

  it("counts copies, as the zone's tab does", async () => {
    act(() =>
      useDeckStore.setState({
        decks: {
          "deck-1": aDeck({
            cards: SIDEBOARD.map((card) => ({ ...card, quantity: 3 })),
          }),
        },
      })
    );
    renderWithProviders(<Sideboard />);

    await userEvent.click(box("Duress"));

    expect(screen.getByText("3 cards selected")).toBeInTheDocument();
  });
});
