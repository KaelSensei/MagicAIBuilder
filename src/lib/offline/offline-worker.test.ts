// @vitest-environment node
/**
 * The shipped offline worker, `public/offline-sw.js`, run as it is (I-19).
 *
 * The worker is plain JavaScript served at `/offline-sw.js`, so nothing
 * imports it. These tests read its text and evaluate it against an in-memory
 * `self`, Cache Storage and network (ADR 0005). They pin what keeps a player
 * from being locked out of the live site: the network answers first and is
 * passed on untouched, the saved page answers only a page the network could
 * not, and everything else is left to the browser.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { InMemoryCacheStorage } from "@/test/cache-storage-fake";
import {
  NO_CONNECTION,
  runServiceWorkerScript,
  WORKER_ORIGIN,
  type FakeNetwork,
  type WorkerAnswer,
} from "@/test/service-worker-fake";
import { shippedSourcesMatching } from "@/test/shipped-sources";
import {
  OFFLINE_CACHE_PREFIX,
  offlineCacheName,
  offlineCopyCacheName,
  offlinePagePath,
  OFFLINE_WORKER_PATH,
} from "./cache-policy";

const WORKER_SOURCE = readFileSync(
  join(process.cwd(), "public", OFFLINE_WORKER_PATH),
  "utf8"
);

const ENGLISH_PAGE = offlinePagePath("en");
const SCRIPT = "/_next/static/chunks/app/offline/page-1a2b.js";

/** A device that saved a deck: its page in one language, and one of its files. */
async function deviceWithCopy(
  page: string = ENGLISH_PAGE,
  copyId = "copy-1"
): Promise<InMemoryCacheStorage> {
  const caches = new InMemoryCacheStorage();
  const copy = await caches.open(offlineCopyCacheName(copyId));
  await copy.put(page, new Response(`saved ${page}`));
  await copy.put(SCRIPT, new Response("saved script"));
  return caches;
}

/** A network that answers every request the same way. */
const answering =
  (body: string, status = 200): FakeNetwork =>
  () =>
    Promise.resolve(new Response(body, { status }));

/** What a page or a file got: its text, where it was sent, or how it failed. */
async function outcomeOf(answer: WorkerAnswer): Promise<string> {
  if (answer.kind !== "answered") return answer.kind;
  const { response } = answer;
  const target = response.headers.get("location");
  return target ? `to ${target.replace(WORKER_ORIGIN, "")}` : response.text();
}

const OPENS_PAGE = { mode: "navigate" };

describe("the offline worker's life", () => {
  it("replaces an older worker at once, so a repaired one never waits for a tab to close", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE);
    await worker.scope.dispatch("install");

    expect(worker.scope.skippedWaiting()).toBe(true);
    expect(worker.caches.names()).toEqual([]);
  });

  it("deletes the copies of older generations when it activates, and keeps the current ones and every other cache", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: [
        offlineCacheName(1),
        offlineCopyCacheName("copy-1"),
        `${offlineCacheName(20)}-copy`,
        "sentry-replay",
        "workbox-precache-v2",
      ],
    });
    await worker.scope.dispatch("activate");

    expect(worker.caches.names()).toEqual([
      offlineCopyCacheName("copy-1"),
      "sentry-replay",
      "workbox-precache-v2",
    ]);
  });
});

/** The events a worker listens for, through `addEventListener` or an `on<event>` handler. */
function eventsListenedFor(source: string): readonly string[] {
  return runServiceWorkerScript(source).scope.listenedEvents();
}

/** The caches left when a worker has activated over an older generation of copies. */
async function cachesLeftByActivation(
  source: string
): Promise<readonly string[]> {
  const worker = runServiceWorkerScript(source, {
    caches: [offlineCacheName(1), "sentry-replay"],
  });
  await worker.scope.dispatch("activate");
  return worker.caches.names();
}

it("listens for its install, its activation and requests only: no push, no background sync", () => {
  expect(eventsListenedFor(WORKER_SOURCE)).toEqual([
    "activate",
    "fetch",
    "install",
  ]);
});

/** A push listener, which the spec rules out. */
const ON_PUSH = "(event) => event.waitUntil(Promise.resolve())";

describe("the checks above, run against workers held here as text", () => {
  it.each([
    ["self.onpush", `self.onpush = ${ON_PUSH};`],
    ["a bare onpush", `onpush = ${ON_PUSH};`],
    [
      "a non-enumerable onpush",
      `Object.defineProperty(self, "onpush", { value: ${ON_PUSH} });`,
    ],
    ["addEventListener", `self.addEventListener("push", ${ON_PUSH});`],
  ])("see a listener set through %s", (_form, handler) => {
    expect(eventsListenedFor(`${WORKER_SOURCE}\n${handler}\n`)).toContain(
      "push"
    );
  });

  it("catch a worker that deletes the older caches outside waitUntil, so the browser may move on while they remain", async () => {
    const source = `self.addEventListener("activate", () => {
  caches.keys().then((keys) =>
    Promise.all(
      keys
        .filter((key) => key.startsWith(${JSON.stringify(OFFLINE_CACHE_PREFIX)}))
        .map((key) => caches.delete(key))
    )
  );
});`;

    expect(await cachesLeftByActivation(WORKER_SOURCE)).toEqual([
      "sentry-replay",
    ]);
    expect(await cachesLeftByActivation(source)).toContain(offlineCacheName(1));
  });
});

describe("the offline worker with a connection", () => {
  it("passes on the live page, even when a copy is saved", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
      network: answering("live"),
    });

    for (const path of ["/decks", ENGLISH_PAGE]) {
      expect(
        await outcomeOf(await worker.scope.request(path, OPENS_PAGE))
      ).toBe("live");
    }
  });

  it("passes on the live site's own error page", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
      network: answering("server error", 500),
    });

    expect(
      await outcomeOf(await worker.scope.request("/decks", OPENS_PAGE))
    ).toBe("server error");
  });

  it("passes on the live file rather than the saved one", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
      network: answering("live script"),
    });

    expect(await outcomeOf(await worker.scope.request(SCRIPT))).toBe(
      "live script"
    );
  });

  it("answers a file that a new release removed from the copy that still needs it", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
      network: answering("gone", 404),
    });

    expect(await outcomeOf(await worker.scope.request(SCRIPT))).toBe(
      "saved script"
    );
    expect(
      await outcomeOf(await worker.scope.request("/_next/static/other.js"))
    ).toBe("gone");
  });

  it.each([
    ["the app's API", "/api/decks", {}],
    ["a page the API sends", "/api/auth/callback/google", OPENS_PAGE],
    ["a request that writes", "/decks", { method: "POST", mode: "navigate" }],
    ["another site", "https://cards.scryfall.io/grid/a.webp", {}],
    ["another site's file under the same path", `https://x.test${SCRIPT}`, {}],
    ["any other file", "/og-image.png", {}],
  ])("leaves %s to the browser", async (_what, path, options) => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
      network: answering("live"),
    });

    expect(await worker.scope.request(path, options)).toEqual({
      kind: "leftToBrowser",
    });
  });
});

describe("the offline worker without a connection", () => {
  it("opens the saved page and its files", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
    });

    expect(
      await outcomeOf(await worker.scope.request(ENGLISH_PAGE, OPENS_PAGE))
    ).toBe(`saved ${ENGLISH_PAGE}`);
    expect(await outcomeOf(await worker.scope.request(SCRIPT))).toBe(
      "saved script"
    );
  });

  it("leads any other page to the saved one, and says which page was asked for", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: await deviceWithCopy(),
    });

    expect(
      await outcomeOf(
        await worker.scope.request("/fr/decks?sort=name", OPENS_PAGE)
      )
    ).toBe(`to ${ENGLISH_PAGE}?from=%2Ffr%2Fdecks%3Fsort%3Dname`);
  });

  it.each(SUPPORTED_LOCALES)(
    "opens a copy saved in %s, whatever language the page asked for is in",
    async (locale) => {
      const saved = offlinePagePath(locale);
      const worker = runServiceWorkerScript(WORKER_SOURCE, {
        caches: await deviceWithCopy(saved),
      });

      for (const other of SUPPORTED_LOCALES.map(offlinePagePath)) {
        const outcome = await outcomeOf(
          await worker.scope.request(other, OPENS_PAGE)
        );
        expect(outcome).toBe(
          other === saved
            ? `saved ${saved}`
            : `to ${saved}?from=${encodeURIComponent(other)}`
        );
      }
    }
  );

  it("fails as the browser would when no deck is saved, and creates no cache", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, {
      caches: ["sentry-replay"],
      network: NO_CONNECTION,
    });

    expect(await worker.scope.request("/decks", OPENS_PAGE)).toEqual({
      kind: "failed",
      error: new TypeError("Failed to fetch"),
    });
    expect(await worker.scope.request(SCRIPT)).toEqual({
      kind: "failed",
      error: new TypeError("Failed to fetch"),
    });
    expect(worker.caches.names()).toEqual(["sentry-replay"]);
  });

  it("never opens a page kept in a cache that is not one of its own", async () => {
    const caches = new InMemoryCacheStorage();
    const other = await caches.open("workbox-precache-v2");
    await other.put(ENGLISH_PAGE, new Response("not ours"));
    const worker = runServiceWorkerScript(WORKER_SOURCE, { caches });

    expect((await worker.scope.request(ENGLISH_PAGE, OPENS_PAGE)).kind).toBe(
      "failed"
    );
  });
});

/**
 * A call that registers a service worker: written plainly, through optional
 * chaining, or broken across lines, since `\s` also matches a line break.
 * It reads raw text, so a comment that names the call also counts.
 */
const SERVICE_WORKER_REGISTRATION = /serviceWorker\s*\??\.\s*register\b/;

describe("offline worker registration", () => {
  it("is called from one module only, which runs when a player saves a deck", () => {
    expect(shippedSourcesMatching(SERVICE_WORKER_REGISTRATION)).toEqual([
      "src/lib/offline/start-worker.ts",
    ]);
  });
});

describe("the registration check, run against code held here as text", () => {
  it.each([
    ["the plain call", 'navigator.serviceWorker.register("/offline-sw.js");'],
    [
      "optional chaining",
      'navigator.serviceWorker?.register("/offline-sw.js");',
    ],
    [
      "a call broken across lines",
      'navigator.serviceWorker\n  .register("/offline-sw.js");',
    ],
  ])("sees %s", (_form, code) => {
    expect(SERVICE_WORKER_REGISTRATION.test(code)).toBe(true);
  });

  it("does not take a call that only reads the registrations for one", () => {
    expect(
      SERVICE_WORKER_REGISTRATION.test(
        "navigator.serviceWorker.getRegistrations();"
      )
    ).toBe(false);
  });
});
