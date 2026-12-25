/**
 * Cache Storage held in memory (ADR 0005): what the offline worker and the
 * page's own cache code (I-19) are tested against, with no browser.
 *
 * Every operation takes effect when its promise settles, on a later macrotask,
 * as the browser's does, so work left out of an `await` is seen missing. A
 * test can make the device run out of room (`fillAfter`) or make a deletion
 * fail (`refuseDeletions`).
 * Not modelled: `Vary`, `add`, `addAll` and requests other than GET.
 *
 * @module test/cache-storage-fake
 */
import { setImmediate as nextMacrotask } from "node:timers/promises";

/** The site whose caches these are: a relative key resolves against it. */
const ORIGIN = "https://app.test";

/** A cache key as the page and the worker write one: a path or a request. */
type CacheKey = string | { readonly url: string };

function addressOf(key: CacheKey): string {
  return new URL(typeof key === "string" ? key : key.url, ORIGIN).href;
}

/** Makes one change on a later macrotask, as the browser does. */
async function settleLater<T>(change: () => T): Promise<T> {
  await nextMacrotask();
  return change();
}

/** One cache: responses by address, each read as often as asked. */
export class InMemoryCache {
  readonly #responses = new Map<string, Response>();
  readonly #claimRoom: () => void;

  /** @param claimRoom - throws when the device has no room for one more file */
  constructor(claimRoom: () => void) {
    this.#claimRoom = claimRoom;
  }

  /** Stores a response; rejects with the browser's `QuotaExceededError` when the device is full. */
  put(key: CacheKey, response: Response): Promise<void> {
    return settleLater(() => {
      this.#claimRoom();
      this.#responses.set(addressOf(key), response);
    });
  }

  /** The response kept under this address, unread, or undefined. */
  match(key: CacheKey): Promise<Response | undefined> {
    return settleLater(() => this.#responses.get(addressOf(key))?.clone());
  }

  /** The addresses held, relative to the site, in the order they were stored. */
  paths(): readonly string[] {
    return [...this.#responses.keys()].map((address) =>
      address.replace(ORIGIN, "")
    );
  }
}

/** Cache Storage. Names keep their creation order, as `caches.keys()` does. */
export class InMemoryCacheStorage {
  readonly #caches = new Map<string, InMemoryCache>();
  #roomLeft = Number.POSITIVE_INFINITY;
  #refusesDeletions = false;

  /** @param existing - the empty caches that exist before the test */
  constructor(existing: readonly string[] = []) {
    for (const name of existing) this.#create(name);
  }

  #create(name: string): InMemoryCache {
    const cache = new InMemoryCache(() => {
      if (this.#roomLeft <= 0) {
        throw new DOMException("Quota exceeded.", "QuotaExceededError");
      }
      this.#roomLeft -= 1;
    });
    this.#caches.set(name, cache);
    return cache;
  }

  /** Opens a cache, creating it when it is new, as the browser does. */
  open(name: string): Promise<InMemoryCache> {
    return settleLater(() => this.#caches.get(name) ?? this.#create(name));
  }

  /** The cache names, in creation order, as they are when the call settles. */
  keys(): Promise<string[]> {
    return settleLater(() => [...this.#caches.keys()]);
  }

  /** Deletes one cache; resolves to whether it existed. */
  delete(name: string): Promise<boolean> {
    return settleLater(() => {
      if (this.#refusesDeletions) {
        throw new DOMException("The operation failed.", "UnknownError");
      }
      return this.#caches.delete(name);
    });
  }

  /** Reads one named cache and never creates it, or every cache in order. */
  async match(
    key: CacheKey,
    options: { readonly cacheName?: string } = {}
  ): Promise<Response | undefined> {
    const names = options.cacheName
      ? [options.cacheName]
      : [...this.#caches.keys()];
    for (const name of names) {
      const found = await this.#caches.get(name)?.match(key);
      if (found) return found;
    }
    return undefined;
  }

  /** The caches that exist now, in creation order. */
  names(): readonly string[] {
    return [...this.#caches.keys()];
  }

  /** The addresses one cache holds now; none when it does not exist. */
  pathsIn(name: string): readonly string[] {
    return this.#caches.get(name)?.paths() ?? [];
  }

  /** Leaves room for this many more files on the device. */
  fillAfter(files: number): void {
    this.#roomLeft = files;
  }

  /** Makes every deletion fail from now on. */
  refuseDeletions(): void {
    this.#refusesDeletions = true;
  }
}
