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
import { offlineCacheName } from "./cache-policy";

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

/** A fetch handler that answers a request from Cache Storage. */
const ANSWER_FROM_CACHE =
  "(event) => event.respondWith(caches.match(event.request))";

/** The current cache name, as a JavaScript string literal for a worker held here as text. */
const CURRENT_CACHE = JSON.stringify(offlineCacheName());

describe("the shipped offline worker", () => {
  it("opens only the current versioned cache when it installs", async () => {
    expect(await cachesOpenedByInstall(WORKER_SOURCE)).toEqual([
      offlineCacheName(),
    ]);
  });

  it("deletes the older offline caches when it activates, and keeps the current one and every other cache", async () => {
    const worker = runServiceWorkerScript(WORKER_SOURCE, [
      offlineCacheName(0),
      "sentry-replay",
      "workbox-precache-v2",
    ]);

    await worker.scope.dispatch("install");
    await worker.scope.dispatch("activate");

    expect(worker.caches.names()).toEqual([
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
      "addEventListener",
      `self.addEventListener("fetch", ${ANSWER_FROM_CACHE});`,
    ],
  ])("see a fetch handler set through %s", (_form, handler) => {
    expect(eventsListenedFor(`${WORKER_SOURCE}\n${handler}\n`)).toContain(
      "fetch"
    );
  });

  it.each([
    ["self.oninstall", "self.oninstall"],
    ["a bare oninstall", "oninstall"],
  ])(
    "judge a worker that installs through %s by what it does",
    async (_form, handler) => {
      const source = `${handler} = (event) => event.waitUntil(caches.open(${CURRENT_CACHE}));`;

      expect(await cachesOpenedByInstall(source)).toEqual([offlineCacheName()]);
    }
  );
});

/** Code files that ship: test files run in Vitest only, so they may name the worker. */
const SHIPPED_CODE = /\.(?:[cm]?js|jsx|tsx?)$/;
const TEST_CODE = /\.test\.tsx?$/;

/**
 * The shipped code files under `src/` whose text contains `needle`.
 *
 * @returns repository paths, sorted
 */
function shippedSourcesContaining(needle: string): readonly string[] {
  return readdirSync(join(process.cwd(), "src"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && SHIPPED_CODE.test(entry.name))
    .filter((entry) => !TEST_CODE.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => readFileSync(path, "utf8").includes(needle))
    .map((path) => relative(process.cwd(), path))
    .sort((a, b) => a.localeCompare(b));
}

describe("offline worker registration", () => {
  it("is called by no shipped code in src/, so the worker stays off until slice 6's airplane-mode test passes", () => {
    expect(shippedSourcesContaining("serviceWorker.register")).toEqual([]);
  });

  it("names the worker file only in the cache policy, whose template documents the file it produces", () => {
    expect(shippedSourcesContaining("offline-sw")).toEqual([
      "src/lib/offline/cache-policy.ts",
    ]);
  });
});
