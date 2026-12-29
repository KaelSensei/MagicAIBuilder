import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OPEN_DECK_STORAGE_KEY } from "@/lib/deck/open-deck-memory";
import { OFFLINE_LEASE_KEY } from "@/lib/offline/cache-policy";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { forgetAccountOnThisDevice } from "./forget-on-this-device";

const OF_THE_ACCOUNT = [
  OPEN_DECK_STORAGE_KEY,
  OFFLINE_LEASE_KEY,
  "magic-ai-builder:saved-playtest:ada:deck-1",
  "magic-ai-builder:saved-playtest:ada:deck-2",
  "magic-ai-builder:last-builds:v1",
];
const OF_THE_BROWSER = [
  "magic-ai-builder-theme",
  "magic-ai-builder:guest-deck:v1",
  "magicaibuilder:filter-presets",
  // Another account of this browser, whose id starts with the same letters.
  "magic-ai-builder:saved-playtest:ada2:deck-1",
];

describe("forgetting a deleted account on this browser", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(restoreBrowserStorage);

  it("removes what belongs to the account, and nothing else", async () => {
    for (const key of [...OF_THE_ACCOUNT, ...OF_THE_BROWSER]) {
      window.localStorage.setItem(key, "{}");
    }

    await forgetAccountOnThisDevice("ada");

    expect(Object.keys(window.localStorage).sort()).toEqual(
      [...OF_THE_BROWSER].sort()
    );
  });

  it("does not fail where the browser blocks its storage", async () => {
    blockBrowserStorage();

    await expect(forgetAccountOnThisDevice("ada")).resolves.toBeUndefined();
  });
});
