/**
 * The shipped offline worker, `public/offline-sw.js`, run as it is (I-19
 * slice 1).
 *
 * The worker is plain JavaScript served at `/offline-sw.js`, so nothing
 * imports it. These tests read its text and evaluate it against an in-memory
 * `self` and Cache Storage (ADR 0005). They pin what slice 1 promises: one
 * versioned cache, the deletion of its older generations and of nothing else,
 * no request answered from a cache, and no registration anywhere in the app.
 *
 * Each check also runs against workers held here as text, never written to
 * `public/`: a worker that is wrong in a way the check must catch, or one
 * written another way that it must still accept.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { runServiceWorkerScript } from "@/test/service-worker-fake";
import { OFFLINE_CACHE_PREFIX, offlineCacheName } from "./cache-policy";

const WORKER_SOURCE = readFileSync(
  join(process.cwd(), "public/offline-sw.js"),
  "utf8"
);

/**
 * The events a worker listens for, through `addEventListener` or an
 * `on<event>` handler.
 */
function eventsListenedFor(source: string): readonly string[] {
  return runServiceWorkerScript(source).scope.listenedEvents();
}

/**
 * Installs a worker over an older generation of the offline cache.
 *
 * @returns the caches the worker had opened when the install ended
 */
async function cachesOpenedByInstall(
  source: string
): Promise<readonly string[]> {
  const worker = runServiceWorkerScript(source, [offlineCacheName(0)]);
  await worker.scope.dispatch("install");
  return worker.caches.opened();
}

/**
 * Installs then activates a worker over an older generation of the offline
 * cache and two caches the product does not own.
 *
 * @returns the caches left when the activation ended
 */
async function cachesLeftByActivation(
  source: string
): Promise<readonly string[]> {
  const worker = runServiceWorkerScript(source, [
    offlineCacheName(0),
    "sentry-replay",
    "workbox-precache-v2",
  ]);
  await worker.scope.dispatch("install");
  await worker.scope.dispatch("activate");
  return worker.caches.names();
}

/** A fetch handler that answers a request from Cache Storage. */
const ANSWER_FROM_CACHE =
  "(event) => event.respondWith(caches.match(event.request))";

/** The current cache name and the prefix, as JavaScript string literals for a worker held here as text. */
const CURRENT_CACHE = JSON.stringify(offlineCacheName());
const PREFIX = JSON.stringify(OFFLINE_CACHE_PREFIX);

describe("the shipped offline worker", () => {
  it("opens only the current versioned cache when it installs", async () => {
    expect(await cachesOpenedByInstall(WORKER_SOURCE)).toEqual([
      offlineCacheName(),
    ]);
  });

  it("deletes the older offline caches when it activates, and keeps the current one and every other cache", async () => {
    expect(await cachesLeftByActivation(WORKER_SOURCE)).toEqual([
      "sentry-replay",
      "workbox-precache-v2",
      offlineCacheName(),
    ]);
  });

  it("listens for install and activate only, so no request is answered from a cache", () => {
    expect(eventsListenedFor(WORKER_SOURCE)).toEqual(["activate", "install"]);
  });
});

describe("the checks above, run against workers held here as text", () => {
  it.each([
    ["self.onfetch", `self.onfetch = ${ANSWER_FROM_CACHE};`],
    ["a bare onfetch", `onfetch = ${ANSWER_FROM_CACHE};`],
    [
      "a non-enumerable onfetch",
      `Object.defineProperty(self, "onfetch", { value: ${ANSWER_FROM_CACHE} });`,
    ],
    [
      "addEventListener",
      `self.addEventListener("fetch", ${ANSWER_FROM_CACHE});`,
    ],
  ])("see a fetch handler set through %s", (_form, handler) => {
    expect(eventsListenedFor(`${WORKER_SOURCE}\n${handler}\n`)).toContain(
      "fetch"
    );
  });

  it.each(["self.oninstall", "oninstall"])(
    "judge a worker that installs through %s by what it does",
    async (handler) => {
      const source = `${handler} = (event) => event.waitUntil(caches.open(${CURRENT_CACHE}));`;

      expect(await cachesOpenedByInstall(source)).toEqual([offlineCacheName()]);
    }
  );

  it("catch a worker that opens its cache outside waitUntil, so the browser may move on before the cache exists", async () => {
    const source = `self.addEventListener("install", () => {
  caches.open(${CURRENT_CACHE});
});`;

    expect(await cachesOpenedByInstall(source)).toEqual([]);
  });

  it("catch a worker that deletes the older caches outside waitUntil, so the browser may move on while they remain", async () => {
    const source = `self.addEventListener("activate", () => {
  caches.keys().then((keys) =>
    Promise.all(
      keys
        .filter((key) => key.startsWith(${PREFIX}) && key !== ${CURRENT_CACHE})
        .map((key) => caches.delete(key))
    )
  );
});`;

    expect(await cachesLeftByActivation(source)).toContain(offlineCacheName(0));
  });
});

/**
 * Code files that ship. Test files run in Vitest only, so they may name the
 * worker or hold a registration as a sample; no other file under `src/` may.
 */
const SHIPPED_CODE = /\.(?:[cm]?js|jsx|tsx?)$/;
const TEST_CODE = /\.test\.tsx?$/;

/**
 * A call that registers a service worker: written plainly, through optional
 * chaining, or broken across lines, since `\s` also matches a line break.
 * It reads raw text, so a comment or a string that names the call also
 * fails the guard, the safe direction. Bracket access
 * (`serviceWorker["register"]`), a comment between the tokens and an alias
 * escape it; the `offline-sw` mention guard still catches our worker's URL.
 */
const SERVICE_WORKER_REGISTRATION = /serviceWorker\s*\??\.\s*register\b/;

/**
 * The shipped code files under `src/` whose text matches `pattern`.
 *
 * @returns repository paths, sorted
 */
function shippedSourcesMatching(pattern: RegExp): readonly string[] {
  return readdirSync(join(process.cwd(), "src"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && SHIPPED_CODE.test(entry.name))
    .filter((entry) => !TEST_CODE.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => pattern.test(readFileSync(path, "utf8")))
    .map((path) => relative(process.cwd(), path))
    .sort((a, b) => a.localeCompare(b));
}

describe("offline worker registration", () => {
  it("is called by no shipped code in src/, so the worker stays off until slice 6's airplane-mode test passes", () => {
    expect(shippedSourcesMatching(SERVICE_WORKER_REGISTRATION)).toEqual([]);
  });

  it("is named by no shipped code in src/, so no shipped code points at its path", () => {
    expect(shippedSourcesMatching(/offline-sw/)).toEqual([]);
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
