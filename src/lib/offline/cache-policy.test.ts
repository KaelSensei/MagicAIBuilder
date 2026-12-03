/**
 * I-19 slice 1: the versioned offline cache name. The shipped worker's own
 * tests, in `offline-worker.test.ts`, tie the worker to this name.
 */
import { describe, expect, it } from "vitest";
import { offlineCacheName } from "./cache-policy";

describe("offlineCacheName", () => {
  it("names the current version and a later one apart", () => {
    expect(offlineCacheName()).toBe("magicaibuilder-offline-v1");
    expect(offlineCacheName(2)).toBe("magicaibuilder-offline-v2");
  });
});
