/**
 * The last build viewed in each deck (I-55 3.1), kept in the browser.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetLastBuilds,
  lastBuildOf,
  rememberBuild,
} from "./last-build-memory";

beforeEach(() => localStorage.clear());

describe("the last build viewed", () => {
  it("is kept for each deck, until the player goes back to the main build", () => {
    rememberBuild("deck-1", "table-b2");
    rememberBuild("deck-2", "budget");
    rememberBuild("deck-1", "shop");

    expect(lastBuildOf("deck-1")).toBe("shop");
    rememberBuild("deck-1", null);
    expect(lastBuildOf("deck-1")).toBeNull();
    expect(lastBuildOf("deck-2")).toBe("budget");
  });

  it("is forgotten for every deck at once", () => {
    rememberBuild("deck-1", "table-b2");
    forgetLastBuilds();

    expect(lastBuildOf("deck-1")).toBeNull();
  });

  it("is kept for the fifty decks viewed last", () => {
    for (let deck = 0; deck <= 50; deck++) rememberBuild(`deck-${deck}`, "b");

    expect(lastBuildOf("deck-0")).toBeNull();
    expect(lastBuildOf("deck-1")).toBe("b");
  });

  it.each(["not json", '{"deck-1":"b"}', '[null,{"deck":"deck-1","build":3}]'])(
    "is the main build when the browser holds %s",
    (stored) => {
      localStorage.setItem("magic-ai-builder:last-builds:v1", stored);

      expect(lastBuildOf("deck-1")).toBeNull();
    }
  );

  it("is the main build when the browser refuses its storage", () => {
    const refused = () => {
      throw new DOMException("denied", "SecurityError");
    };
    const spies = (["getItem", "setItem", "removeItem"] as const).map((call) =>
      vi.spyOn(Storage.prototype, call).mockImplementation(refused)
    );

    rememberBuild("deck-1", "table-b2");
    forgetLastBuilds();
    expect(lastBuildOf("deck-1")).toBeNull();
    for (const spy of spies) spy.mockRestore();
  });
});
