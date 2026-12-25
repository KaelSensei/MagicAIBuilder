// @vitest-environment node
/**
 * Saving and reading a deck through the real wiring (I-19): the app's routes,
 * Cache Storage, the lease and the worker's registration, with the browser's
 * own objects held in memory. In Node, whose `Response` and `Blob` are one
 * family, as a browser's are.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryCacheStorage } from "@/test/cache-storage-fake";
import { browserSavedCopy } from "./browser-copy";
import { browserDeckSaver } from "./browser-device";
import { offlineCopyCacheName } from "./cache-policy";
import type { DeckSaver } from "./save-deck";
import { anApiDeck } from "./testing/offline-copy-builder";

const SCRIPT = "/_next/static/chunks/page-1.js";
const PROXY = "/api/proxy-card-image?url=";

const typed = (body: string, type: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": type } });

let caches: InMemoryCacheStorage;
/** What the image route answers; a WebP unless the test says otherwise. */
let imageAnswer: () => Response | Promise<Response>;
const asked: string[] = [];
const register = vi.fn(() => Promise.resolve());

/** The site, as far as saving a deck asks it. */
async function site(path: string): Promise<Response> {
  asked.push(path);
  if (path.startsWith(PROXY)) return imageAnswer();
  if (path === "/api/auth/session") {
    return Response.json({
      user: { id: "player-a" },
      expires: new Date(Date.now() + 1_000_000).toISOString(),
    });
  }
  if (path === "/api/decks/deck-1") return Response.json(anApiDeck());
  if (path === "/offline/fr") {
    return typed(`<script src="${SCRIPT}"></script>`, "text/html");
  }
  if (path === SCRIPT) return typed("run()", "application/javascript");
  return typed("not found", "text/plain", 404);
}

/** Local storage, as far as the lease uses it. */
function memoryStorage() {
  const held = new Map<string, string>();
  return {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  };
}

async function save(saver: DeckSaver) {
  const answer = await saver.plan("deck-1");
  if (answer.kind !== "planned") return answer;
  return saver.save(answer.plan, {
    locale: "fr",
    signal: new AbortController().signal,
    onProgress: () => undefined,
  });
}

beforeEach(() => {
  caches = new InMemoryCacheStorage();
  imageAnswer = () => typed("picture", "image/webp");
  asked.length = 0;
  register.mockClear();
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("window", { localStorage: memoryStorage() });
  vi.stubGlobal("navigator", {
    serviceWorker: {
      register,
      ready: Promise.resolve(),
      getRegistrations: () => Promise.resolve([]),
    },
  });
  vi.stubGlobal("fetch", site);
});

afterEach(() => vi.unstubAllGlobals());

describe("saving a deck in the browser", () => {
  it("fetches the pictures through the app, starts the worker, and opens again", async () => {
    const answer = await save(browserDeckSaver());

    expect(answer).toMatchObject({
      kind: "saved",
      copy: { accountId: "player-a", locale: "fr", missingPictures: 0 },
    });
    const pictures = asked.filter((path) => path.startsWith(PROXY));
    expect(pictures).toHaveLength(4);
    for (const path of pictures) {
      expect(decodeURIComponent(path.slice(PROXY.length))).toMatch(
        /^https:\/\/cards\.scryfall\.io\/grid\//
      );
    }
    expect(register).toHaveBeenCalledExactlyOnceWith("/offline-sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    const [cacheName = ""] = caches.names();
    expect(caches.pathsIn(cacheName).slice(0, 2)).toEqual([
      SCRIPT,
      "/offline/fr",
    ]);
    expect(await browserSavedCopy().open()).toMatchObject({
      kind: "open",
      copy: { deck: { name: "Goblin Night" } },
    });
  });

  it.each([
    ["an error", () => typed("busy", "text/plain", 429)],
    ["a page in place of a picture", () => typed("<html>", "text/html")],
    ["a lost connection", () => Promise.reject(new TypeError("offline"))],
  ])("counts a picture as missing after %s", async (_what, answer) => {
    let isFirst = true;
    imageAnswer = () => {
      if (!isFirst) return typed("picture", "image/webp");
      isFirst = false;
      return answer();
    };

    expect(await save(browserDeckSaver())).toMatchObject({
      kind: "saved",
      copy: { missingPictures: 1 },
    });
  });

  it("saves nothing in a browser without service workers", async () => {
    vi.stubGlobal("navigator", {});

    expect(await save(browserDeckSaver())).toEqual({
      kind: "refused",
      reason: "unsupported",
    });
  });

  it("gives up on a worker that never starts", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal("navigator", {
      serviceWorker: {
        register,
        ready: new Promise(() => undefined),
        getRegistrations: () => Promise.resolve([]),
      },
    });
    const saving = save(browserDeckSaver());
    await vi.waitFor(() => expect(register).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(10_000);

    expect(await saving).toEqual({ kind: "refused", reason: "unsupported" });
    expect(caches.pathsIn(offlineCopyCacheName("any"))).toEqual([]);
    expect(caches.names()).toEqual([]);
    vi.useRealTimers();
  });
});
