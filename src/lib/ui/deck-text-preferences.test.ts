import { beforeEach, describe, expect, it } from "vitest";
import {
  DECK_TEXT_PREFERENCES_STORAGE_KEY,
  readDeckTextPreferences,
  useDeckTextPreferencesStore,
} from "./deck-text-preferences";

beforeEach(() => {
  useDeckTextPreferencesStore.setState(
    useDeckTextPreferencesStore.getInitialState(),
    true
  );
  localStorage.clear();
});

/** What the store shows beside each name. */
function shown() {
  const { manaCost, price } = useDeckTextPreferencesStore.getState();
  return { manaCost, price };
}

describe("what the deck's text shows beside the names (I-37 requirement 2.6)", () => {
  it("starts with the names alone", () => {
    expect(shown()).toEqual({ manaCost: false, price: false });
  });

  it("adds and removes one detail, and leaves the other", () => {
    const { toggle } = useDeckTextPreferencesStore.getState();
    toggle("price");
    toggle("manaCost");
    toggle("price");

    expect(shown()).toEqual({ manaCost: true, price: false });
  });

  it("comes back on the next visit", async () => {
    useDeckTextPreferencesStore.getState().toggle("price");
    const stored = localStorage.getItem(DECK_TEXT_PREFERENCES_STORAGE_KEY);
    useDeckTextPreferencesStore.setState({ price: false });
    localStorage.setItem(DECK_TEXT_PREFERENCES_STORAGE_KEY, stored ?? "null");

    await useDeckTextPreferencesStore.persist.rehydrate();

    expect(shown()).toEqual({ manaCost: false, price: true });
  });
});

describe("readDeckTextPreferences", () => {
  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "price"],
    ["words in place of yes and no", { manaCost: "true", price: 1 }],
  ])("shows the names alone on %s", (_label, persisted) => {
    expect(readDeckTextPreferences(persisted)).toEqual({
      manaCost: false,
      price: false,
    });
  });

  it("reads each detail on its own", () => {
    expect(readDeckTextPreferences({ manaCost: true, price: "?" })).toEqual({
      manaCost: true,
      price: false,
    });
  });
});
