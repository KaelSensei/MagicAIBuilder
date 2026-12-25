// The offline worker (I-19). It lets a player read the one deck they saved on
// this device when there is no connection. Registered only when a deck is
// saved (src/lib/offline/start-worker.ts), removed when it is deleted.
//
// The live site always comes first: a request goes to the network, and the
// saved files answer only what the network could not. Nothing is stored here.
//
// To take it out of service, ship this file with these lines alone:
//   self.addEventListener("install", () => self.skipWaiting());
//   self.addEventListener("activate", (event) => {
//     event.waitUntil(self.registration.unregister());
//   });
// Each device replaces it at its next page load (docs/adr/0012).
//
// src/lib/offline/offline-worker.test.ts runs this file and ties the names
// below to src/lib/offline/cache-policy.ts.
const PREFIX = "magicaibuilder-offline-";
const CURRENT = `${PREFIX}v2-`;
const PAGES = ["/offline/en", "/offline/fr"];
const STATIC_FILES = "/_next/static/";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) => name.startsWith(PREFIX) && !name.startsWith(CURRENT)
            )
            .map((name) => caches.delete(name))
        )
      )
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    event.respondWith(openPage(request, url));
  } else if (url.pathname.startsWith(STATIC_FILES)) {
    event.respondWith(openFile(request, url));
  }
});

/** A file of the saved copy, or undefined. Naming the cache never creates it. */
async function savedFile(path) {
  const names = await caches.keys();
  for (const cacheName of names.filter((name) => name.startsWith(CURRENT))) {
    const file = await caches.match(path, { cacheName, ignoreVary: true });
    if (file) return file;
  }
  return undefined;
}

/** The live page; without a connection the saved one, whatever was asked for. */
async function openPage(request, url) {
  try {
    return await fetch(request);
  } catch (error) {
    const asked =
      PAGES.includes(url.pathname) && (await savedFile(url.pathname));
    if (asked) return asked;
    for (const page of PAGES) {
      if (await savedFile(page)) {
        const target = new URL(page, self.location.origin);
        target.searchParams.set("from", url.pathname + url.search);
        return Response.redirect(target.href);
      }
    }
    throw error;
  }
}

/**
 * The live file; the saved one without a connection, or when a later release
 * has removed a file the saved page still asks for.
 */
async function openFile(request, url) {
  let live;
  let failure;
  try {
    live = await fetch(request);
    if (live.ok) return live;
  } catch (error) {
    failure = error;
  }
  const saved = await savedFile(url.pathname);
  if (saved) return saved;
  if (live) return live;
  throw failure;
}
