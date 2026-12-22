import { beforeEach, describe, expect, it } from "vitest";
import {
  DECK_VIEW_PREFERENCES_STORAGE_KEY,
  GRID_DENSITIES,
  isGroupFolded,
  readDeckViewPreferences,
  useDeckViewPreferencesStore,
} from "./deck-view-preferences";

/** Writes a stored preference blob the way the persist middleware does. */
function storeBlob(state: unknown): void {
  localStorage.setItem(
    DECK_VIEW_PREFERENCES_STORAGE_KEY,
    JSON.stringify({ state, version: 0 })
  );
}

/** Drops what is held in memory and reads the browser's copy again, as a reload does. */
async function reload(): Promise<void> {
  const stored = localStorage.getItem(DECK_VIEW_PREFERENCES_STORAGE_KEY);
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  localStorage.setItem(DECK_VIEW_PREFERENCES_STORAGE_KEY, stored ?? "null");
  await useDeckViewPreferencesStore.persist.rehydrate();
}

/** Folds or opens groups of a deck through the store's action. */
function setFolded(
  deckId: string,
  groupKeys: readonly string[],
  folded: boolean
): void {
  useDeckViewPreferencesStore
    .getState()
    .setGroupsFolded(deckId, groupKeys, folded);
}

/** Whether the store holds the group as folded. */
function folded(deckId: string, groupKey: string): boolean {
  return isGroupFolded(
    useDeckViewPreferencesStore.getState(),
    deckId,
    groupKey
  );
}

beforeEach(() => {
  useDeckViewPreferencesStore.setState(
    useDeckViewPreferencesStore.getInitialState(),
    true
  );
  localStorage.clear();
});

describe("the view and the card size of the deck editor (I-37 requirement 2.2)", () => {
  it("starts in the grid, six cards a row", () => {
    expect(useDeckViewPreferencesStore.getInitialState()).toMatchObject({
      viewMode: "grid",
      gridCols: 6,
    });
  });

  it("goes back to the grid from the list", () => {
    useDeckViewPreferencesStore.getState().setViewMode("list");
    useDeckViewPreferencesStore.getState().setViewMode("grid");

    expect(useDeckViewPreferencesStore.getState().viewMode).toBe("grid");
  });

  it.each(GRID_DENSITIES)("shows %d cards a row when asked", (density) => {
    useDeckViewPreferencesStore.getState().setGridCols(density);

    expect(useDeckViewPreferencesStore.getState().gridCols).toBe(density);
  });

  it("keeps the list view after a reload", async () => {
    useDeckViewPreferencesStore.getState().setViewMode("list");

    await reload();

    expect(useDeckViewPreferencesStore.getState().viewMode).toBe("list");
  });

  it("keeps the number of cards per row after a reload", async () => {
    useDeckViewPreferencesStore.getState().setGridCols(3);

    await reload();

    expect(useDeckViewPreferencesStore.getState().gridCols).toBe(3);
  });

  it("opens the grid when the browser holds a view the editor does not offer", async () => {
    storeBlob({ viewMode: "stacks" });

    await useDeckViewPreferencesStore.persist.rehydrate();

    expect(useDeckViewPreferencesStore.getState().viewMode).toBe("grid");
  });

  it("shows six cards a row when the browser holds a density the editor does not offer", async () => {
    storeBlob({ viewMode: "list", gridCols: 5 });

    await useDeckViewPreferencesStore.persist.rehydrate();

    expect(useDeckViewPreferencesStore.getState()).toMatchObject({
      viewMode: "list",
      gridCols: 6,
    });
  });
});

describe("the folded groups of a deck (I-37 requirement 3.1)", () => {
  it("keeps a folded group folded after a reload, and the others open", async () => {
    setFolded("deck-1", ["creature"], true);

    await reload();

    expect(folded("deck-1", "creature")).toBe(true);
    expect(folded("deck-1", "land")).toBe(false);
  });

  it("opens the named groups and leaves the rest folded", () => {
    setFolded("deck-1", ["creature", "land", "instant"], true);

    setFolded("deck-1", ["creature", "instant"], false);

    expect(useDeckViewPreferencesStore.getState().foldedGroups).toEqual({
      "deck-1": ["land"],
    });
  });

  it("keeps nothing for a deck whose groups are all open", () => {
    setFolded("deck-1", ["creature"], true);
    setFolded("deck-2", ["land"], true);

    setFolded("deck-1", ["creature"], false);

    expect(useDeckViewPreferencesStore.getState().foldedGroups).toEqual({
      "deck-2": ["land"],
    });
  });

  it("forgets the deck folded longest ago once it remembers its limit of decks", () => {
    for (let n = 0; n < 100; n++) {
      setFolded(`deck-${n}`, ["land"], true);
    }
    setFolded("deck-0", ["creature"], true);

    setFolded("one-more", ["land"], true);

    expect(folded("deck-0", "land")).toBe(true);
    expect(folded("deck-1", "land")).toBe(false);
    expect(folded("deck-2", "land")).toBe(true);
    expect(folded("one-more", "land")).toBe(true);
  });

  it("opens every group of a deck whose stored folds cannot be read", async () => {
    storeBlob({
      foldedGroups: {
        "deck-1": ["creature", 7],
        "deck-2": 3,
        "deck-3": [null],
      },
    });

    await useDeckViewPreferencesStore.persist.rehydrate();

    expect(useDeckViewPreferencesStore.getState().foldedGroups).toEqual({
      "deck-1": ["creature"],
    });
  });

  it("folds a group of one deck only", () => {
    setFolded("deck-1", ["creature"], true);
    setFolded("deck-2", ["land"], true);

    expect(folded("deck-2", "creature")).toBe(false);
    expect(folded("deck-1", "creature")).toBe(true);
  });

  it("stores a group once when it is folded twice", () => {
    setFolded("deck-1", ["creature"], true);
    setFolded("deck-1", ["creature", "land"], true);

    expect(useDeckViewPreferencesStore.getState().foldedGroups).toEqual({
      "deck-1": ["creature", "land"],
    });
  });
});

describe("readDeckViewPreferences", () => {
  it.each([2, 3, 4, 6, 8])("accepts %d cards per row", (gridCols) => {
    expect(readDeckViewPreferences({ gridCols }).gridCols).toBe(gridCols);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["text", "list"],
    ["an empty object", {}],
    ["a density stored as text", { gridCols: "4" }],
    ["folded groups that are null", { foldedGroups: null }],
    ["folded groups that are text", { foldedGroups: "creature" }],
  ])(
    "starts from the grid, six a row, all groups open, on %s",
    (_label, persisted) => {
      expect(readDeckViewPreferences(persisted)).toEqual({
        viewMode: "grid",
        gridCols: 6,
        foldedGroups: {},
      });
    }
  );
});
