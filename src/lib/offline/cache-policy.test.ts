/**
 * I-19: the names of the offline copy's caches and page. The shipped worker's
 * own tests, in `offline-worker.test.ts`, tie the worker to them.
 */
import { describe, expect, it } from "vitest";
import {
  isOfflineCacheName,
  offlineCacheName,
  offlineCopyCacheName,
  offlinePagePath,
} from "./cache-policy";

describe("offlineCacheName", () => {
  it("names the current version and a later one apart", () => {
    expect(offlineCacheName()).toBe("magicaibuilder-offline-v2");
    expect(offlineCacheName(3)).toBe("magicaibuilder-offline-v3");
  });
});

describe("the names of a copy", () => {
  it("gives each copy a cache of its own, in the current generation", () => {
    expect(offlineCopyCacheName("a1")).toBe("magicaibuilder-offline-v2-a1");
  });

  it("tells the product's offline caches from any other", () => {
    expect(isOfflineCacheName(offlineCacheName(1))).toBe(true);
    expect(isOfflineCacheName(offlineCopyCacheName("a1"))).toBe(true);
    expect(isOfflineCacheName("sentry-replay")).toBe(false);
    expect(isOfflineCacheName("old-magicaibuilder-offline-v1")).toBe(false);
  });

  it("puts the page of each language outside the localized pages", () => {
    expect(offlinePagePath("fr")).toBe("/offline/fr");
  });
});
