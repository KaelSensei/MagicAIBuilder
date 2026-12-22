/**
 * The "Add to another deck…" picker of a deck row (I-37): which decks it
 * offers, and what it says when the listing or the add does not go through.
 * Runs against the in-memory deck API through the real deck client.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AddToOtherDeckDialog } from "@/components/deck/AddToOtherDeckDialog";
import type { ApiDeck } from "@/lib/db/deck-api";
import { aDeckCard } from "@/test/builders/card";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { recordToasts } from "@/test/toast-recorder";

const deckApi = installFakeDeckClient();
const toasts = recordToasts();

const SOL_RING = aDeckCard({
  id: "a-sol-ring",
  scryfallId: "sol-ring-print",
  name: "Sol Ring",
  typeLine: "Artifact",
});

/** A saved deck of the player, updated on the given day of November 2026. */
function playerDeck(id: string, name: string, day: number): ApiDeck {
  const updatedAt = `2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`;
  return { ...emptyApiDeck(id, name), version: 1, updatedAt };
}

const DECK_A = playerDeck("deck-a", "Deck A", 20);

/** Saves `count` decks of the player beside deck A, "Deck 1" to "Deck <count>". */
function seedNumberedDecks(count: number): void {
  for (let number = 1; number <= count; number += 1) {
    deckApi.seedDeck(playerDeck(`deck-${number}`, `Deck ${number}`, 1));
  }
}

/** Opens the picker for Sol Ring from deck A; returns the close spy. */
function renderPicker(locale: TestLocale = "en") {
  const onClose = vi.fn();
  renderWithProviders(
    <AddToOtherDeckDialog
      card={SOL_RING}
      openDeckId={DECK_A.id}
      onClose={onClose}
    />,
    { locale }
  );
  return onClose;
}

/** The deck buttons, in the order the picker lists them. */
async function listedDecks(): Promise<string[]> {
  const list = await screen.findByRole("list");
  return within(list)
    .getAllByRole("button")
    .map((button) => button.textContent ?? "");
}

beforeEach(() => {
  toasts.mockClear();
  deckApi.seedDeck(DECK_A);
});

describe("AddToOtherDeckDialog", () => {
  it("lists the other decks, the open one left out, most recently updated first", async () => {
    deckApi.seedDeck(playerDeck("kaalia", "Kaalia", 3));
    deckApi.seedDeck(playerDeck("atraxa", "Atraxa", 18));
    renderPicker();

    expect(await listedDecks()).toEqual(["Atraxa", "Kaalia"]);
    expect(screen.getByRole("radio", { name: "Main" })).toBeChecked();
    expect(deckApi.fetchDecks).toHaveBeenCalledWith(0, 50);
  });

  it("filters the decks by name", async () => {
    deckApi.seedDeck(playerDeck("kaalia", "Kaalia", 3));
    deckApi.seedDeck(playerDeck("atraxa", "Atraxa", 18));
    const user = userEvent.setup();
    renderPicker();

    await user.type(
      await screen.findByRole("searchbox", {
        name: "Filter your decks by name",
      }),
      "kaa"
    );

    expect(await listedDecks()).toEqual(["Kaalia"]);
    await user.type(screen.getByRole("searchbox"), "zz");
    expect(screen.getByText("No deck matches this name.")).toBeInTheDocument();
  });

  it("says the player has no other deck", async () => {
    renderPicker();

    expect(
      await screen.findByText("You have no other deck.")
    ).toBeInTheDocument();
  });

  it("offers every deck of a player who has more than one page of them", async () => {
    seedNumberedDecks(60);
    renderPicker();

    const listed = await listedDecks();
    expect(listed).toHaveLength(60);
    expect(new Set(listed).size).toBe(60);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("offers the decks it read when a page fails, says how many are missing, and reads them on a retry", async () => {
    seedNumberedDecks(60);
    const firstPage = await deckApi.fetchDecks(0, 50);
    deckApi.fetchDecks
      .mockResolvedValueOnce(firstPage)
      .mockRejectedValueOnce(new DeckApiRefusal(500));
    const user = userEvent.setup();
    renderPicker();

    // The first page holds the open deck and 49 others; 11 of the 61 are missing.
    expect(await listedDecks()).toHaveLength(49);
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("11 of your decks could not be loaded.");
    await user.click(within(notice).getByRole("button", { name: "Retry" }));

    await waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument()
    );
    expect(await listedDecks()).toHaveLength(60);
  });

  it("says in French that one deck is missing", async () => {
    seedNumberedDecks(50);
    const firstPage = await deckApi.fetchDecks(0, 50);
    deckApi.fetchDecks
      .mockResolvedValueOnce(firstPage)
      .mockRejectedValueOnce(new DeckApiRefusal(500));
    renderPicker("fr");

    expect(await screen.findByRole("list")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Un de vos decks n’a pas pu être chargé."
    );
  });

  it("offers a retry when the decks cannot be read", async () => {
    deckApi.seedDeck(playerDeck("kaalia", "Kaalia", 3));
    deckApi.fetchDecks.mockRejectedValueOnce(new DeckApiRefusal(500));
    const user = userEvent.setup();
    renderPicker();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your decks.");
    await user.click(within(alert).getByRole("button", { name: "Retry" }));

    expect(await listedDecks()).toEqual(["Kaalia"]);
  });

  it("says the deck already holds the most copies allowed, writes nothing and stays open", async () => {
    // CR 903.5b: one copy of each card in a Commander deck.
    deckApi.seedDeck({
      ...playerDeck("kaalia", "Kaalia", 3),
      cards: [
        {
          ...SOL_RING,
          id: "kaalia-sol-ring",
          deckId: "kaalia",
          scryfallId: "sol-ring-print",
          notes: null,
          isCommander: false,
          isPartner: false,
        },
      ],
    });
    const user = userEvent.setup();
    const onClose = renderPicker();

    await user.click(await screen.findByRole("button", { name: "Kaalia" }));

    expect(
      await screen.findByText("Kaalia already holds the most copies allowed")
    ).toBeInTheDocument();
    expect(deckApi.addCard).not.toHaveBeenCalled();
    expect(deckApi.updateCardQuantity).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("offers a retry when the add fails, and closes once the retry is stored", async () => {
    deckApi.seedDeck(playerDeck("kaalia", "Kaalia", 3));
    deckApi.addCard.mockRejectedValueOnce(new DeckApiRefusal(500));
    const user = userEvent.setup();
    const onClose = renderPicker();

    await user.click(await screen.findByRole("radio", { name: "Considering" }));
    await user.click(await screen.findByRole("button", { name: "Kaalia" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not add Sol Ring to Kaalia.");
    expect(deckApi.savedDeck("kaalia")?.cards).toEqual([]);

    await user.click(within(alert).getByRole("button", { name: "Retry" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(deckApi.savedDeck("kaalia")?.cards).toEqual([
      expect.objectContaining({ name: "Sol Ring", zone: "maybeboard" }),
    ]);
    expect(toasts).toHaveBeenCalledWith(
      "success",
      "Added Sol Ring to Kaalia (Considering)"
    );
  });

  it("speaks French", async () => {
    deckApi.seedDeck(playerDeck("kaalia", "Kaalia", 3));
    renderPicker("fr");

    expect(
      await screen.findByRole("dialog", {
        name: "Ajouter Sol Ring à un autre deck",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Réserve" })).not.toBeChecked();
  });
});
