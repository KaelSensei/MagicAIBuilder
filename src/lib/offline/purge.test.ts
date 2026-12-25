/**
 * Taking the saved copy off the device (I-19 requirement 3.1): on sign-out,
 * before a sign-in, on the player's request, or when it is no longer theirs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  blockBrowserStorage,
  restoreBrowserStorage,
} from "@/test/browser-storage";
import { InMemoryCacheStorage } from "@/test/cache-storage-fake";
import {
  OFFLINE_LEASE_KEY,
  OFFLINE_TICKET_KEY,
  offlineCacheName,
  offlineCopyCacheName,
} from "./cache-policy";
import { hasOfflineTrace, purgeOfflineCopy } from "./purge";

const OTHER_KEY = "magic-ai-builder-theme";

/** A worker registration: which script it runs, and whether it was removed. */
function registrationOf(script: string) {
  return {
    active: { scriptURL: `https://app.test${script}` },
    unregister: vi.fn(() => Promise.resolve(true)),
  };
}

/** Gives the page these browser features. */
function installBrowser(
  caches: InMemoryCacheStorage | undefined,
  registrations: readonly ReturnType<typeof registrationOf>[] = []
) {
  vi.stubGlobal("caches", caches);
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistrations: () => Promise.resolve(registrations) },
  });
}

beforeEach(() => {
  window.localStorage.setItem(OFFLINE_LEASE_KEY, "{}");
  window.localStorage.setItem(OFFLINE_TICKET_KEY, "{}");
  window.localStorage.setItem(OTHER_KEY, "dark");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
  restoreBrowserStorage();
  window.localStorage.clear();
});

describe("purgeOfflineCopy", () => {
  it("deletes every offline cache of any generation, the lease, the ticket and the worker, and nothing else", async () => {
    const caches = new InMemoryCacheStorage([
      offlineCacheName(1),
      "sentry-replay",
      offlineCopyCacheName("copy-1"),
      offlineCopyCacheName("half-downloaded"),
    ]);
    const ours = registrationOf("/offline-sw.js");
    const other = registrationOf("/other-sw.js");
    installBrowser(caches, [ours, other]);

    await purgeOfflineCopy();

    expect(caches.names()).toEqual(["sentry-replay"]);
    expect(Object.keys(window.localStorage)).toEqual([OTHER_KEY]);
    expect(ours.unregister).toHaveBeenCalledOnce();
    expect(other.unregister).not.toHaveBeenCalled();
  });

  it("withdraws the lease at once, before anything slow", () => {
    installBrowser(new InMemoryCacheStorage());

    void purgeOfflineCopy();

    expect(window.localStorage.getItem(OFFLINE_LEASE_KEY)).toBeNull();
    expect(window.localStorage.getItem(OFFLINE_TICKET_KEY)).toBeNull();
  });

  it("still withdraws the lease and the worker when the browser fails to delete a cache", async () => {
    const caches = new InMemoryCacheStorage([offlineCopyCacheName("copy-1")]);
    caches.refuseDeletions();
    const ours = registrationOf("/offline-sw.js");
    installBrowser(caches, [ours]);

    await expect(purgeOfflineCopy()).resolves.toBeUndefined();

    expect(window.localStorage.getItem(OFFLINE_LEASE_KEY)).toBeNull();
    expect(ours.unregister).toHaveBeenCalledOnce();
  });

  it("never holds a sign-out back for more than three seconds", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("caches", { keys: () => new Promise(() => undefined) });
    let isOver = false;
    void purgeOfflineCopy().then(() => {
      isOver = true;
    });

    await vi.advanceTimersByTimeAsync(2_999);
    expect(isOver).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isOver).toBe(true);
  });

  it("does nothing, and does not fail, in a browser without caches, workers or storage", async () => {
    vi.stubGlobal("caches", undefined);
    blockBrowserStorage();

    await expect(purgeOfflineCopy()).resolves.toBeUndefined();
  });
});

describe("hasOfflineTrace", () => {
  it.each([OFFLINE_LEASE_KEY, OFFLINE_TICKET_KEY])(
    "sees a device that holds %s",
    async (key) => {
      window.localStorage.clear();
      window.localStorage.setItem(key, "{}");
      installBrowser(new InMemoryCacheStorage());

      expect(await hasOfflineTrace()).toBe(true);
    }
  );

  it("sees a cache left behind by a deletion that failed", async () => {
    window.localStorage.clear();
    installBrowser(new InMemoryCacheStorage([offlineCacheName(1)]));

    expect(await hasOfflineTrace()).toBe(true);
  });

  it("sees nothing on a device that never saved a deck", async () => {
    window.localStorage.clear();
    installBrowser(new InMemoryCacheStorage(["sentry-replay"]));
    expect(await hasOfflineTrace()).toBe(false);

    vi.stubGlobal("caches", undefined);
    blockBrowserStorage();
    expect(await hasOfflineTrace()).toBe(false);
  });
});
