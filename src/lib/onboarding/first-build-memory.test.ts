/**
 * What this browser remembers for the first deck checklist (I-39 functional requirements 5.1 and
 * 5.2), over jsdom's own storage and stand-ins that refuse.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockBrowserStorage,
  fillBrowserStorageQuota,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import {
  rememberChecklistView,
  rememberedChecklistView,
  rememberHandDealt,
  subscribeToFirstBuildMemory,
  wasHandDealt,
} from "./first-build-memory";

const DECK = { id: "guest", createdAt: new Date("2026-12-23T10:00:00Z") };

beforeEach(() => localStorage.clear());

afterEach(() => {
  restoreBrowserStorage();
  // A value the browser takes again replaces the one it refused.
  rememberChecklistView("open");
  rememberHandDealt({ id: "none", createdAt: new Date(0) });
  localStorage.clear();
});

describe("the checklist's view", () => {
  it.each(["open", "folded", "hidden"] as const)("comes back %s", (view) => {
    rememberChecklistView(view);

    expect(rememberedChecklistView()).toBe(view);
  });

  it.each(["", "true", '{"view":"hidden"}', "HIDDEN"])(
    "reads %j, which it never wrote, as no choice",
    (garbage) => {
      localStorage.setItem("mab-first-deck-checklist", garbage);

      expect(rememberedChecklistView()).toBeNull();
    }
  );

  it.each([
    { refusal: "blocks its storage", refuse: blockBrowserStorage },
    { refusal: "has no room left", refuse: fillBrowserStorageQuota },
  ])("holds for the visit when the browser $refusal", ({ refuse }) => {
    refuse();
    expect(rememberedChecklistView()).toBeNull();

    rememberChecklistView("hidden");

    expect(rememberedChecklistView()).toBe("hidden");
  });

  it("tells its readers of a change until they leave", () => {
    const onChange = vi.fn();
    const leave = subscribeToFirstBuildMemory(onChange);

    rememberChecklistView("folded");
    expect(onChange).toHaveBeenCalledTimes(1);

    leave();
    rememberChecklistView("open");
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("the hand dealt", () => {
  it("is known for the deck it came from", () => {
    expect(wasHandDealt(DECK)).toBe(false);

    rememberHandDealt(DECK);

    expect(wasHandDealt(DECK)).toBe(true);
    expect(wasHandDealt({ ...DECK, id: "other" })).toBe(false);
  });

  it("does not pass to the next guest deck, which has the same id", () => {
    rememberHandDealt(DECK);

    expect(
      wasHandDealt({ ...DECK, createdAt: new Date("2026-12-24T10:00:00Z") })
    ).toBe(false);
  });
});
