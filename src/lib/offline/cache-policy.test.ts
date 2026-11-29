/**
 * I-19 slice 1: a versioned offline cache, with no deck stored and no
 * request answered from the cache.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  OFFLINE_WORKER_REGISTRATION,
  cachesToDelete,
  decideOfflineFetch,
  offlineCacheName,
  offlineWorkerSource,
} from "./cache-policy";

describe("offlineCacheName", () => {
  it("names the current version and a later one apart", () => {
    expect(offlineCacheName()).toBe("magicaibuilder-offline-v1");
    expect(offlineCacheName(2)).toBe("magicaibuilder-offline-v2");
  });
});

describe("cachesToDelete", () => {
  it("drops older offline caches and leaves the current one and every other cache", () => {
    expect(
      cachesToDelete(
        [
          "magicaibuilder-offline-v1",
          "magicaibuilder-offline-v0",
          "sentry-replay",
          "workbox-precache",
        ],
        offlineCacheName()
      )
    ).toEqual(["magicaibuilder-offline-v0"]);
  });
});

describe("decideOfflineFetch", () => {
  it("sends every request to the network, including a deck the player asked to keep", () => {
    expect(decideOfflineFetch({ url: "https://magicaibuilder.com/deck/abc" })).toEqual({
      kind: "network",
    });
    expect(decideOfflineFetch({ url: "https://magicaibuilder.com/" })).toEqual({
      kind: "network",
    });
  });
});

describe("offline worker registration", () => {
  it("stays off until the airplane-mode test passes, and the layout does not register it", () => {
    expect(OFFLINE_WORKER_REGISTRATION).toBe("off");
    const layout = readFileSync(
      join(process.cwd(), "src/app/[locale]/layout.tsx"),
      "utf8"
    );
    expect(layout).not.toContain("offline-sw.js");
    expect(layout).not.toContain("serviceWorker.register");
  });

  it("publishes a worker that opens the versioned cache and never listens for fetch", () => {
    const source = offlineWorkerSource();
    const published = readFileSync(join(process.cwd(), "public/offline-sw.js"), "utf8");

    expect(source).toContain(offlineCacheName());
    expect(source).not.toContain("addEventListener(\"fetch\"");
    expect(published).toBe(source);
  });
});
