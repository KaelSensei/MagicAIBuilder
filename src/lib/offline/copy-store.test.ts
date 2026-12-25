// @vitest-environment node
/**
 * The store of offline copies (I-19 slice 2), on Cache Storage and in memory.
 */
import { expect, it } from "vitest";
import { InMemoryCacheStorage } from "@/test/cache-storage-fake";
import { offlineCopyCacheName } from "./cache-policy";
import { createCopyStore } from "./copy-store";
import { describeCopyStoreContract } from "./testing/copy-store-contract";
import { InMemoryCopyStore } from "./testing/in-memory-copy-store";
import { anOfflineCopy } from "./testing/offline-copy-builder";

describeCopyStoreContract("Cache Storage", () => {
  const caches = new InMemoryCacheStorage();
  return {
    store: createCopyStore(() => caches),
    fillAfter: (files) => caches.fillAfter(files),
  };
});

describeCopyStoreContract("in memory", () => {
  const store = new InMemoryCopyStore();
  return { store, fillAfter: (files) => store.fillAfter(files) };
});

const COPY_CACHE = offlineCopyCacheName("copy-1");

it("keeps the page's files under their own address, where the worker looks for them", async () => {
  const caches = new InMemoryCacheStorage();
  const draft = await createCopyStore(() => caches).begin("copy-1");

  await draft.addFile({ path: "/offline/en", response: new Response("page") });

  const page = await caches.match("/offline/en", { cacheName: COPY_CACHE });
  expect(await page?.text()).toBe("page");
});

it("deletes the copies of any generation but the one kept, and no other cache", async () => {
  const caches = new InMemoryCacheStorage([
    "magicaibuilder-offline-v1",
    "sentry-replay",
    COPY_CACHE,
    offlineCopyCacheName("copy-10"),
  ]);
  const store = createCopyStore(() => caches);

  await store.keepOnly("copy-1");
  expect(caches.names()).toEqual(["sentry-replay", COPY_CACHE]);

  await store.keepOnly(null);
  expect(caches.names()).toEqual(["sentry-replay"]);
});

it("never creates a cache by looking for a copy", async () => {
  const caches = new InMemoryCacheStorage();
  const store = createCopyStore(() => caches);

  await store.read("copy-1");
  await store.picture("copy-1", "https://cards.scryfall.io/a.webp");

  expect(caches.names()).toEqual([]);
});

it.each([
  ["a later format", { ...anOfflineCopy(), format: 99 }],
  ["no account", { ...anOfflineCopy(), accountId: undefined }],
  ["another copy's id", { ...anOfflineCopy(), copyId: "copy-9" }],
  ["no deck", { ...anOfflineCopy(), deck: null }],
  ["a list", []],
])("has no copy to read when the device holds %s", async (_what, stored) => {
  const caches = new InMemoryCacheStorage();
  const cache = await caches.open(COPY_CACHE);
  await cache.put("/offline-copy/deck.json", Response.json(stored));

  expect(await createCopyStore(() => caches).read("copy-1")).toBeNull();
});
