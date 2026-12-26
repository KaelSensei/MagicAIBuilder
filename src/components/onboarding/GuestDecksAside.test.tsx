/**
 * The decks a guest set aside, at the top of the guest builder: seen, opened
 * again, deleted only on a second yes.
 *
 * Sociable: the slot, its on-demand code, the deck store and the browser
 * storage are real.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { readDecksAside, setDeckAside } from "@/lib/deck/guest-decks-aside";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { GuestDecksAsideSlot } from "./GuestDecksAsideSlot";

function deckNamed(name: string, createdAt: string): Deck {
  return {
    ...createGuestDeck(),
    name,
    cards: [aDeckCard({ name: "Island" })],
    createdAt: new Date(createdAt),
  };
}

const list = () =>
  screen.findByRole("region", { name: "Decks set aside in this browser" });

beforeEach(() => {
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

describe("guest decks set aside", () => {
  it("shows nothing to a guest who has none", () => {
    const { container } = renderWithProviders(<GuestDecksAsideSlot />);

    expect(container).toBeEmptyDOMElement();
  });

  it("names a deck the player never named in their language", async () => {
    setDeckAside(deckNamed(createGuestDeck().name, "2026-12-01T10:00:00.000Z"));
    renderWithProviders(<GuestDecksAsideSlot />, { locale: "fr" });

    expect(
      await screen.findByRole("button", { name: /Deck invité$/ })
    ).toBeVisible();
    expect(screen.getByText("Deck invité, 1 carte")).toBeVisible();
  });

  it("opens a deck again, and the open one takes its place", async () => {
    setDeckAside(deckNamed("My brew", "2026-12-01T10:00:00.000Z"));
    saveGuestDeck(deckNamed("Sample", "2026-12-02T10:00:00.000Z"));
    renderWithProviders(<GuestDecksAsideSlot />);
    expect(await list()).toHaveTextContent("My brew, 1 card");

    await userEvent.click(
      screen.getByRole("button", { name: "Open again: My brew" })
    );

    expect(useDeckStore.getState().decks[GUEST_DECK_ID]?.name).toBe("My brew");
    expect(await list()).toHaveTextContent("Sample, 1 card");
    expect(await list()).toHaveFocus();
  });

  it("deletes a deck only once the guest confirms", async () => {
    setDeckAside(deckNamed("My brew", "2026-12-01T10:00:00.000Z"));
    setDeckAside(deckNamed("Other", "2026-12-02T10:00:00.000Z"));
    renderWithProviders(<GuestDecksAsideSlot />);
    await list();

    await userEvent.click(
      screen.getByRole("button", { name: "Delete “My brew”" })
    );
    const question = await screen.findByRole("dialog");
    expect(readDecksAside()).toHaveLength(2);
    await userEvent.click(
      within(question).getByRole("button", { name: "Delete" })
    );

    await waitFor(() =>
      expect(readDecksAside().map(({ name }) => name)).toEqual(["Other"])
    );
  });

  it("hides for the visit and keeps the decks", async () => {
    setDeckAside(deckNamed("My brew", "2026-12-01T10:00:00.000Z"));
    renderWithProviders(<GuestDecksAsideSlot />);
    await list();

    await userEvent.click(
      screen.getByRole("button", { name: "Hide the decks set aside" })
    );

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(readDecksAside()).toHaveLength(1);
  });
});
