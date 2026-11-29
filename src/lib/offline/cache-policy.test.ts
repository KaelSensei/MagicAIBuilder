/**
 * I-19 slice 1: a versioned offline cache, with no deck stored and no
 * request answered from the cache.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { offlineCacheName, offlineWorkerSource } from "./cache-policy";

describe("offlineCacheName", () => {
  it("names the current version and a later one apart", () => {
    expect(offlineCacheName()).toBe("magicaibuilder-offline-v1");
    expect(offlineCacheName(2)).toBe("magicaibuilder-offline-v2");
  });
});

describe("offlineWorkerSource", () => {
  it("publishes a worker that opens the versioned cache and never listens for fetch", () => {
    const source = offlineWorkerSource();
    const published = readFileSync(join(process.cwd(), "public/offline-sw.js"), "utf8");

    expect(source).toContain(offlineCacheName());
    expect(source).not.toContain("addEventListener(\"fetch\"");
    expect(published).toBe(source);
  });
});
