import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { renderWithProviders } from "@/test/render";
import { CommanderOnlyDeckButton } from "./CommanderOnlyDeckButton";

// Sociable: the real deck store and deck client run; only the deck API is in memory.
const deckApi = installFakeDeckClient();

const START = "Start with only the commander";
const TALRAND = aScryfallCard({
  id: "talrand-m13",
  name: "Talrand, Sky Summoner",
  type_line: "Legendary Creature — Merfolk Wizard",
  color_identity: ["U"],
});

function renderButton(locale: "en" | "fr" = "en") {
  const onComplete = vi.fn();
  const view = renderWithProviders(
    <CommanderOnlyDeckButton commander={TALRAND} onComplete={onComplete} />,
    { locale }
  );
  return { onComplete, ...view };
}

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  useDeckStore.setState({ decks: {}, activeDeckId: null });
});

describe("CommanderOnlyDeckButton (I-54 slice 18)", () => {
  it("creates a deck named after the commander, seats it alone and opens the deck", async () => {
    const { onComplete } = renderButton();
    fireEvent.click(screen.getByRole("button", { name: START }));

    await waitFor(() => expect(onComplete).toHaveBeenCalledOnce());
    const deckId: unknown = onComplete.mock.calls[0]?.[0];
    const deck = useDeckStore.getState().decks[String(deckId)];
    expect(deck?.name).toBe("Talrand, Sky Summoner");
    expect(deck?.commander?.name).toBe("Talrand, Sky Summoner");
    expect(deck?.cards).toEqual([]);
    expect(deck?.isAIGenerated).toBe(false);
  });

  it("creates one deck when pressed twice", async () => {
    const { onComplete } = renderButton();
    const button = screen.getByRole("button", { name: START });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(onComplete).toHaveBeenCalled());
    expect(deckApi.createDeck).toHaveBeenCalledOnce();
  });

  it("says the deck was not created, and the next press asks for the same deck", async () => {
    const sentFetch = vi.spyOn(globalThis, "fetch");
    deckApi.createDeck.mockRejectedValueOnce(new DeckApiRefusal(503));
    const { onComplete } = renderButton();
    fireEvent.click(screen.getByRole("button", { name: START }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The deck could not be created. Try again."
    );
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: START }));
    await waitFor(() => expect(onComplete).toHaveBeenCalledOnce());
    const keys = sentFetch.mock.calls.flatMap(([url, init]) =>
      url === "/api/decks"
        ? [new Headers(init?.headers).get("Idempotency-Key")]
        : []
    );
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("opens nothing when the wizard was closed before the deck was created", async () => {
    let answer = (_deck: ReturnType<typeof emptyApiDeck>) => {};
    deckApi.createDeck.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    const { onComplete, unmount } = renderButton();
    fireEvent.click(screen.getByRole("button", { name: START }));
    await waitFor(() => expect(deckApi.createDeck).toHaveBeenCalled());
    unmount();
    await act(async () => {
      answer(emptyApiDeck("late"));
    });
    await waitFor(() =>
      expect(useDeckStore.getState().decks["late"]).toBeDefined()
    );

    expect(onComplete).not.toHaveBeenCalled();
    expect(useDeckStore.getState().activeDeckId).toBeNull();
  });

  it("is not offered over a guest deck, which it would overwrite", () => {
    useDeckStore.setState({ activeDeckId: GUEST_DECK_ID });
    renderButton();

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("speaks French to a French player", () => {
    renderButton("fr");

    expect(
      screen.getByRole("button", { name: "Commencer avec le commandant seul" })
    ).toBeInTheDocument();
  });
});
