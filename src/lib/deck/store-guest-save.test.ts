/**
 * A signed-out player presses Ctrl/Cmd+S in the guest builder (I-39): the deck
 * lives in this browser, so the save never asks the server for it. Until
 * 2026-12-25 it read the deck back from the browser's storage: when the browser
 * refused to store it, the cards on screen were replaced by an empty deck.
 *
 * Sociable: the real deck store and toast store; only `window.localStorage`
 * and `fetch`, the browser's own edges, are replaced.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useToastStore } from "@/hooks/useToast";
import { GUEST_DECK_ID, loadGuestDeck } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  fillBrowserStorageQuota,
  restoreBrowserStorage,
} from "@/test/browser-storage";

const SOL_RING = aScryfallCard({ name: "Sol Ring", type_line: "Artifact" });

const request = vi.fn<typeof fetch>();

/** The toasts on screen, as their kind and message key. */
function toasts() {
  return useToastStore
    .getState()
    .toasts.map(({ type, message }) => ({ type, message }));
}

beforeEach(async () => {
  vi.stubGlobal("fetch", request);
  await useDeckStore.getState().setActiveDeck(GUEST_DECK_ID);
  useToastStore.setState({ toasts: [] });
  request.mockClear();
});

afterEach(() => {
  restoreBrowserStorage();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

it("keeps the guest deck in this browser and says it is saved", async () => {
  window.localStorage.clear();

  await useDeckStore.getState().forceSave();

  expect(loadGuestDeck()?.id).toBe(GUEST_DECK_ID);
  expect(toasts()).toEqual([
    { type: "success", message: { key: "deck.sync.saved" } },
  ]);
  expect(request).not.toHaveBeenCalled();
});

it("keeps the cards on screen and says so when the browser refuses to store them", async () => {
  fillBrowserStorageQuota();
  await useDeckStore.getState().addCard(SOL_RING, { printing: "explicit" });
  useToastStore.setState({ toasts: [] });

  await useDeckStore.getState().forceSave();

  expect(
    useDeckStore.getState().decks[GUEST_DECK_ID]?.cards.map(({ name }) => name)
  ).toEqual(["Sol Ring"]);

  expect(toasts()).toEqual([
    { type: "error", message: { key: "deck.sync.guestNotKept" } },
  ]);
  expect(request).not.toHaveBeenCalled();
});
