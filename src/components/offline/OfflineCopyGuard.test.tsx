/**
 * Every page follows the session for the saved deck (I-19 requirements 3.1 and
 * 3.2): it never outlives the sign-in that saved it, whatever ended that.
 *
 * Sociable: the real lease, purge, session reader and copy store, on browser
 * storage and Cache Storage held in memory. Only the site's answer is set.
 */
import { waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OFFLINE_LEASE_KEY,
  offlineCopyCacheName,
} from "@/lib/offline/cache-policy";
import { InMemoryCacheStorage } from "@/test/cache-storage-fake";
import { renderWithProviders } from "@/test/render";
import { OfflineCopyGuard } from "./OfflineCopyGuard";

const DAY = 24 * 60 * 60 * 1000;
const COPY = offlineCopyCacheName("copy-1");

let caches: InMemoryCacheStorage;
let siteAnswer: () => Promise<Response>;
const site = vi.fn(() => siteAnswer());

const signedInAs = (id: string) => () =>
  Promise.resolve(
    Response.json({
      user: { id },
      expires: new Date(Date.now() + 7 * DAY).toISOString(),
    })
  );

function renderGuard() {
  return renderWithProviders(<OfflineCopyGuard />, {
    session: null,
  });
}

const lease = () => window.localStorage.getItem(OFFLINE_LEASE_KEY);

beforeEach(() => {
  caches = new InMemoryCacheStorage([COPY, "sentry-replay"]);
  siteAnswer = signedInAs("player-a");
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("fetch", site);
  window.localStorage.setItem(
    OFFLINE_LEASE_KEY,
    JSON.stringify({
      copyId: "copy-1",
      accountId: "player-a",
      deckId: "deck-1",
      confirmedAt: Date.now() - DAY,
      expiresAt: Date.now() + DAY,
    })
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  site.mockClear();
  window.localStorage.clear();
});

describe("OfflineCopyGuard", () => {
  it("keeps the copy of the account signed in, and moves its end date later", async () => {
    const before = lease();
    renderGuard();

    await waitFor(() => expect(lease()).not.toBe(before));
    expect(caches.names()).toEqual([COPY, "sentry-replay"]);
  });

  it.each([
    ["the session has ended", () => Promise.resolve(Response.json(null))],
    ["another account is signed in", signedInAs("player-b")],
  ])("deletes the copy when %s", async (_when, answer) => {
    siteAnswer = answer;
    renderGuard();

    await waitFor(() => expect(caches.names()).toEqual(["sentry-replay"]));
    expect(lease()).toBeNull();
  });

  it("keeps the copy when the site cannot be asked", async () => {
    siteAnswer = () => Promise.reject(new TypeError("Failed to fetch"));
    renderGuard();

    await waitFor(() => expect(site).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(caches.names()).toEqual([COPY, "sentry-replay"]);
    expect(lease()).not.toBeNull();
  });

  it("asks the site nothing on a device that never saved a deck", async () => {
    window.localStorage.clear();
    caches = new InMemoryCacheStorage(["sentry-replay"]);
    vi.stubGlobal("caches", caches);
    renderGuard();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(site).not.toHaveBeenCalled();
  });

  it("deletes the copy, whoever is signed in, once the feature is switched off", async () => {
    vi.stubEnv("NEXT_PUBLIC_OFFLINE_DECKS", "off");
    renderGuard();

    await waitFor(() => expect(caches.names()).toEqual(["sentry-replay"]));
    expect(lease()).toBeNull();
    expect(site).not.toHaveBeenCalled();
  });
});
