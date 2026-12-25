import { afterEach, describe, expect, it, vi } from "vitest";
import {
  focusedDeckOf,
  storedHiddenRows,
  storeFocusedDeck,
  storeHiddenRows,
} from "./comparison-preference";

describe("the comparison's choices kept on this device", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("remembers the hidden rows, in the table's order", () => {
    storeHiddenRows(new Set(["routes", "colourIdentity"]));

    expect([...storedHiddenRows()]).toEqual(["colourIdentity", "routes"]);
  });

  it("forgets a stored row the table no longer has", () => {
    localStorage.setItem("mab-precon-hidden-rows", "routes,retired");

    expect([...storedHiddenRows()]).toEqual(["routes"]);
  });

  it("keeps the focused deck of one line only", () => {
    storeFocusedDeck("fdc", "fdc-white");

    expect(focusedDeckOf("fdc")).toBe("fdc-white");
    expect(focusedDeckOf("cmm")).toBeNull();

    storeFocusedDeck("fdc", null);
    expect(focusedDeckOf("fdc")).toBeNull();
  });

  it("shows everything when the browser blocks its storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => storeHiddenRows(new Set(["routes"]))).not.toThrow();
    expect(storedHiddenRows().size).toBe(0);
    expect(focusedDeckOf("fdc")).toBeNull();
  });
});
