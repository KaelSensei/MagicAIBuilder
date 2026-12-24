/**
 * How this browser remembers the way its reader looks at a deck someone else
 * built (I-37 requirements 2.7 and 2.8).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chooseReaderView,
  READER_VIEW_STORAGE_KEY,
  rememberedReaderChoice,
  shownReaderView,
  subscribeToReaderChoice,
} from "./reader-view-preferences";

/** Makes the screen narrower than 768 px, or wide again. */
function setNarrow(matches: boolean): void {
  vi.stubGlobal("matchMedia", () => ({ matches }));
}

const stored = () => localStorage.getItem(READER_VIEW_STORAGE_KEY);

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the remembered view", () => {
  it("is read back when the page still offers it", () => {
    for (const choice of [
      "list",
      "cards",
      "stacks",
      "stacks-on-narrow",
      "text",
    ]) {
      localStorage.setItem(READER_VIEW_STORAGE_KEY, choice);

      expect(rememberedReaderChoice()).toBe(choice);
    }
  });

  it("is the list when nothing readable is stored", () => {
    expect(rememberedReaderChoice()).toBe("list");

    localStorage.setItem(READER_VIEW_STORAGE_KEY, "table");
    expect(rememberedReaderChoice()).toBe("list");
  });

  it("is written at each choice, apart from the builder's", () => {
    chooseReaderView("text");

    expect(READER_VIEW_STORAGE_KEY).toBe("magic-ai-builder-reader-view");
    expect(stored()).toBe("text");
  });

  it("tells the page of each choice, until it stops listening", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeToReaderChoice(onChange);

    chooseReaderView("cards");
    expect(onChange).toHaveBeenCalledTimes(1);

    unsubscribe();
    chooseReaderView("text");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("a browser that refuses to store", () => {
  const refusal = () => {
    throw new DOMException("denied", "SecurityError");
  };

  it("holds the choice for the visit, until one can be stored", () => {
    vi.stubGlobal("localStorage", { getItem: refusal, setItem: refusal });
    expect(rememberedReaderChoice()).toBe("list");

    chooseReaderView("text");
    expect(rememberedReaderChoice()).toBe("text");

    vi.unstubAllGlobals();
    chooseReaderView("cards");
    expect(rememberedReaderChoice()).toBe("cards");
  });
});

describe("the view on a screen", () => {
  it("is the chosen one on a wide screen", () => {
    expect(shownReaderView("stacks", false)).toBe("stacks");
    expect(shownReaderView("stacks-on-narrow", false)).toBe("stacks");
  });

  it("is the list in place of stacks chosen on a wide screen, once it is narrow", () => {
    expect(shownReaderView("stacks", true)).toBe("list");
    expect(shownReaderView("stacks-on-narrow", true)).toBe("stacks");
  });

  it("is any other view on a narrow screen too: the page never outgrows it", () => {
    for (const view of ["list", "cards", "text"] as const) {
      expect(shownReaderView(view, true)).toBe(view);
    }
  });
});

describe("the choice of the stacks", () => {
  it("holds on narrow screens once made on one", () => {
    setNarrow(true);
    chooseReaderView("stacks");

    expect(rememberedReaderChoice()).toBe("stacks-on-narrow");
  });

  it("made on a wide screen, holds there only", () => {
    setNarrow(false);
    chooseReaderView("stacks");

    expect(rememberedReaderChoice()).toBe("stacks");
  });

  it("pressed again on a wide screen, keeps what the narrow one was told", () => {
    setNarrow(true);
    chooseReaderView("stacks");
    setNarrow(false);
    chooseReaderView("stacks");

    expect(rememberedReaderChoice()).toBe("stacks-on-narrow");
  });

  it("is forgotten with the stacks", () => {
    setNarrow(true);
    chooseReaderView("stacks");
    chooseReaderView("list");
    expect(rememberedReaderChoice()).toBe("list");

    setNarrow(false);
    chooseReaderView("stacks");
    expect(rememberedReaderChoice()).toBe("stacks");
  });
});
