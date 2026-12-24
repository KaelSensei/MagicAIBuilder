/**
 * How this browser remembers the way its reader looks at a deck someone else
 * built (I-37 requirements 2.7 and 2.8).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  READER_VIEW_PREFERENCES_STORAGE_KEY,
  readReaderViewPreferences,
  shownReaderView,
  useReaderViewPreferencesStore,
} from "./reader-view-preferences";

/** Makes the screen narrower than 768 px, or wide again. */
function setNarrow(matches: boolean): void {
  vi.stubGlobal("matchMedia", () => ({ matches }));
}

const { getInitialState, getState, setState } = useReaderViewPreferencesStore;

beforeEach(() => {
  setState(getInitialState(), true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the stored view", () => {
  it("is read back when the page still offers it", () => {
    for (const view of ["list", "cards", "stacks", "text"]) {
      expect(readReaderViewPreferences({ view, stacksOnNarrow: true })).toEqual(
        { view, stacksOnNarrow: true }
      );
    }
  });

  it("is the list when nothing readable is stored", () => {
    for (const stored of [
      undefined,
      null,
      "stacks",
      {},
      { view: "table", stacksOnNarrow: "yes" },
    ]) {
      expect(readReaderViewPreferences(stored)).toEqual({
        view: "list",
        stacksOnNarrow: false,
      });
    }
  });

  it("is written at each choice, apart from the builder's", () => {
    getState().setView("text");

    expect(READER_VIEW_PREFERENCES_STORAGE_KEY).toBe(
      "magic-ai-builder-reader-view"
    );
    expect(
      JSON.parse(
        localStorage.getItem(READER_VIEW_PREFERENCES_STORAGE_KEY) ?? "null"
      )
    ).toMatchObject({ state: { view: "text", stacksOnNarrow: false } });
  });

  it("comes back when the page loads again", async () => {
    localStorage.setItem(
      READER_VIEW_PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { view: "stacks", stacksOnNarrow: true } })
    );

    await useReaderViewPreferencesStore.persist.rehydrate();

    expect(getState()).toMatchObject({ view: "stacks", stacksOnNarrow: true });
  });
});

describe("the view on a screen", () => {
  it("is the chosen one on a wide screen", () => {
    expect(
      shownReaderView({ view: "stacks", stacksOnNarrow: false }, false)
    ).toBe("stacks");
  });

  it("is the list in place of stacks chosen on a wide screen, once it is narrow", () => {
    expect(
      shownReaderView({ view: "stacks", stacksOnNarrow: false }, true)
    ).toBe("list");
    expect(
      shownReaderView({ view: "stacks", stacksOnNarrow: true }, true)
    ).toBe("stacks");
  });

  it("is any other view on a narrow screen too: the page never outgrows it", () => {
    for (const view of ["list", "cards", "text"] as const) {
      expect(shownReaderView({ view, stacksOnNarrow: false }, true)).toBe(view);
    }
  });
});

describe("the choice of the stacks", () => {
  it("holds on narrow screens once made on one", () => {
    setNarrow(true);
    getState().setView("stacks");

    expect(getState().stacksOnNarrow).toBe(true);
  });

  it("made on a wide screen, holds there only", () => {
    setNarrow(false);
    getState().setView("stacks");

    expect(getState().stacksOnNarrow).toBe(false);
  });

  it("pressed again on a wide screen, keeps what the narrow one was told", () => {
    setNarrow(true);
    getState().setView("stacks");
    setNarrow(false);
    getState().setView("stacks");

    expect(getState().stacksOnNarrow).toBe(true);
  });

  it("is forgotten with the stacks", () => {
    setNarrow(true);
    getState().setView("stacks");
    getState().setView("list");
    expect(getState().stacksOnNarrow).toBe(false);

    setNarrow(false);
    getState().setView("stacks");
    expect(getState().stacksOnNarrow).toBe(false);
  });
});
