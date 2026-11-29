/**
 * An in-memory service-worker scope and Cache Storage, so a test can run a
 * worker script shipped under `public/` as it is: no browser, no `vi.mock`
 * (ADR 0005).
 *
 * `runServiceWorkerScript` evaluates the script in a fresh `node:vm` context
 * whose only globals are the fake `self` and `caches`. The test then
 * dispatches lifecycle events and reads which caches exist. The `Cache`
 * objects are not modelled: `open` resolves to nothing, so a worker that tries
 * to store a response fails its install. That is deliberate while the offline
 * cache stores nothing (I-19 slice 1).
 *
 * @module test/service-worker-fake
 */
import { runInNewContext } from "node:vm";

/** The lifecycle events a test can send. No slice answers requests yet, so `fetch` is not one. */
export type ServiceWorkerLifecycleEvent = "install" | "activate";

/** The part of `ExtendableEvent` a worker uses. */
export interface FakeExtendableEvent {
  waitUntil(work: PromiseLike<unknown>): void;
}

type ExtendableEventListener = (event: FakeExtendableEvent) => void;

/** Cache Storage held in memory. Names keep their creation order, as `caches.keys()` does. */
export class InMemoryCacheStorage {
  readonly #names: Set<string>;
  readonly #opened: string[] = [];

  /** @param existing - the caches that exist before the worker runs */
  constructor(existing: readonly string[] = []) {
    this.#names = new Set(existing);
  }

  /** Records the call and creates the cache when it is new. */
  open(name: string): Promise<void> {
    this.#opened.push(name);
    this.#names.add(name);
    return Promise.resolve();
  }

  /** The cache names, in creation order. */
  keys(): Promise<string[]> {
    return Promise.resolve([...this.#names]);
  }

  /** Deletes one cache; resolves to whether it existed. */
  delete(name: string): Promise<boolean> {
    return Promise.resolve(this.#names.delete(name));
  }

  /** The caches that exist now, in creation order. */
  names(): readonly string[] {
    return [...this.#names];
  }

  /** Every name the worker opened, in call order. */
  opened(): readonly string[] {
    return [...this.#opened];
  }
}

/** The worker's `self`: it records listeners and lets a test dispatch lifecycle events. */
export class FakeServiceWorkerScope {
  readonly #listeners = new Map<string, ExtendableEventListener[]>();

  /** Registers a listener, as `ServiceWorkerGlobalScope.addEventListener` does. */
  addEventListener(type: string, listener: ExtendableEventListener): void {
    this.#listeners.set(type, [...(this.#listeners.get(type) ?? []), listener]);
  }

  /** The event types the worker listens for, sorted. */
  listenedEvents(): readonly string[] {
    return [...this.#listeners.keys()].sort((a, b) => a.localeCompare(b));
  }

  /**
   * Dispatches one lifecycle event, then waits for every promise the listeners
   * passed to `waitUntil`, as the browser does before it moves the worker on.
   *
   * @throws when one of those promises rejects, as a failed install or activation would
   */
  async dispatch(type: ServiceWorkerLifecycleEvent): Promise<void> {
    const pending: PromiseLike<unknown>[] = [];
    const event: FakeExtendableEvent = {
      waitUntil: (work) => {
        pending.push(work);
      },
    };
    for (const listener of this.#listeners.get(type) ?? []) listener(event);
    await Promise.all(pending);
  }
}

/** A worker script evaluated against the fakes. */
export interface RunningServiceWorker {
  readonly scope: FakeServiceWorkerScope;
  readonly caches: InMemoryCacheStorage;
}

/**
 * Evaluates a worker script in a fresh context whose globals are a fake `self`
 * and a fake `caches`. Top-level code runs at once, as when the browser starts
 * the worker; lifecycle events wait for `scope.dispatch`.
 *
 * @param source - the script text, as the server would serve it
 * @param existingCaches - caches already in Cache Storage, for instance an older generation
 * @returns the fakes, to dispatch events and read the caches
 */
export function runServiceWorkerScript(
  source: string,
  existingCaches: readonly string[] = []
): RunningServiceWorker {
  const scope = new FakeServiceWorkerScope();
  const caches = new InMemoryCacheStorage(existingCaches);
  runInNewContext(source, { self: scope, caches });
  return { scope, caches };
}
