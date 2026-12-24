/**
 * The collection's layout and order, kept in this browser: what comes back on
 * the next visit, and what the page does when nothing usable was kept.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  storeCollectionLayout,
  storeCollectionSort,
  storedCollectionLayout,
  storedCollectionSort,
} from "./collection-view-preference";

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.localStorage.clear();
});

describe("the collection's layout and order", () => {
  it.each(["grid", "list"] as const)(
    "come back as %s on the next visit",
    (layout) => {
      storeCollectionLayout(layout);
      storeCollectionSort({ key: "price", dir: "desc" });

      expect(storedCollectionLayout()).toBe(layout);
      expect(storedCollectionSort()).toEqual({ key: "price", dir: "desc" });
    }
  );

  it("are none on a first visit", () => {
    expect(storedCollectionLayout()).toBeNull();
    expect(storedCollectionSort()).toBeNull();
  });

  // The two names are what players' browsers already hold: another name would forget their choice.
  it("are read under the names browsers already hold", () => {
    globalThis.localStorage.setItem("mab-collection-layout", "list");
    storeCollectionSort({ key: "name", dir: "asc" });

    expect(storedCollectionLayout()).toBe("list");
    expect(
      globalThis.localStorage.getItem("mab-collection-sort")
    ).not.toBeNull();
  });

  it("are none when what was kept is no longer offered", () => {
    globalThis.localStorage.setItem("mab-collection-layout", "carousel");
    globalThis.localStorage.setItem("mab-collection-sort", "rarity-asc");

    expect(storedCollectionLayout()).toBeNull();
    expect(storedCollectionSort()).toBeNull();
  });

  it("are none, and break nothing, in a browser that blocks its storage", () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    expect(() => storeCollectionLayout("list")).not.toThrow();
    expect(storedCollectionLayout()).toBeNull();
    expect(storedCollectionSort()).toBeNull();
  });
});
