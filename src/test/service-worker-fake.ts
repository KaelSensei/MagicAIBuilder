/**
 * An in-memory service-worker scope and Cache Storage, so a test can run a
 * worker script shipped under `public/` as it is: no browser, no `vi.mock`
 * (ADR 0005).
 *
 * `runServiceWorkerScript` evaluates the script in a fresh `node:vm` context.
 * As in a browser, `self` is the worker's global object, and its only other
 * globals are `addEventListener` and the fake `caches`. So the fake sees a
 * listener however the worker sets it: `self.addEventListener`, a bare
 * `addEventListener`, `self.onfetch = …` or a bare `onfetch = …`. The test
 * then dispatches lifecycle events and reads which caches exist. Cache Storage
 * operations settle on a later macrotask, so the work a worker keeps out of
 * `waitUntil` is still unfinished when `dispatch` returns. The `Cache`
 * objects are not modelled: `open` resolves to nothing, so a worker that tries
 * to store a response fails its install. That is deliberate while the offline
 * cache stores nothing (I-19 slice 1).
 *
 * @module test/service-worker-fake
 */
import { setImmediate as nextMacrotask } from "node:timers/promises";
import { runInNewContext } from "node:vm";

/** The lifecycle events a test can send. No slice answers requests yet, so `fetch` is not one. */
export type ServiceWorkerLifecycleEvent = "install" | "activate";

/** The part of `ExtendableEvent` a worker uses. */
export interface FakeExtendableEvent {
  waitUntil(work: PromiseLike<unknown>): void;
}

type ExtendableEventListener = (event: FakeExtendableEvent) => void;

/**
 * An event handler attribute: `on` and the event type. Every service-worker
 * event type is lowercase (`oninstall`, `onfetch`, `onnotificationclick`), so
 * a helper the worker names `onRequest` is not mistaken for one. An all
 * lowercase helper such as `function online() {}` does read as a handler for
 * an event named "line"; the check that lists the events then fails loudly,
 * so rename the helper.
 */
const EVENT_HANDLER_ATTRIBUTE = /^on([a-z]+)$/;

/** True when an `on<type>` property holds a function, as a handler does. */
function isListener(value: unknown): value is ExtendableEventListener {
  return typeof value === "function";
}

/**
 * Makes one Cache Storage change on a later macrotask. The browser moves a
 * worker on once the promises it passed to `waitUntil` settle, and may stop it
 * then. Settling later, not at once, leaves the work the worker kept out of
 * `waitUntil` unfinished when `dispatch` returns, so a check sees it missing.
 */
async function settleLater<T>(change: () => T): Promise<T> {
  await nextMacrotask();
  return change();
}

/**
 * Cache Storage held in memory. Names keep their creation order, as
 * `caches.keys()` does. Each operation takes effect when its promise settles,
 * on a later macrotask.
 */
export class InMemoryCacheStorage {
  readonly #names: Set<string>;
  readonly #opened: string[] = [];

  /** @param existing - the caches that exist before the worker runs */
  constructor(existing: readonly string[] = []) {
    this.#names = new Set(existing);
  }

  /** Creates the cache when it is new, and records the opening, once it settles. */
  open(name: string): Promise<void> {
    return settleLater(() => {
      this.#opened.push(name);
      this.#names.add(name);
    });
  }

  /** The cache names, in creation order, as they are when the call settles. */
  keys(): Promise<string[]> {
    return settleLater(() => [...this.#names]);
  }

  /** Deletes one cache once the call settles; resolves to whether it existed. */
  delete(name: string): Promise<boolean> {
    return settleLater(() => this.#names.delete(name));
  }

  /** The caches that exist now, in creation order. */
  names(): readonly string[] {
    return [...this.#names];
  }

  /** Every name the worker has finished opening, in the order the openings settled. */
  opened(): readonly string[] {
    return [...this.#opened];
  }
}

/**
 * The worker's global scope, as the test sees it: it holds the worker's
 * listeners and lets a test dispatch lifecycle events.
 */
export class FakeServiceWorkerScope {
  readonly #listeners = new Map<string, ExtendableEventListener[]>();
  /** The worker's global object. `self` points back at it, as in a browser. */
  readonly #global: Record<string, unknown>;

  /** @param caches - the Cache Storage the worker sees as `caches` */
  constructor(caches: InMemoryCacheStorage) {
    this.#global = {
      caches,
      addEventListener: (type: string, listener: ExtendableEventListener) => {
        this.#listeners.set(type, [
          ...(this.#listeners.get(type) ?? []),
          listener,
        ]);
      },
    };
    this.#global.self = this.#global;
  }

  /** Runs the worker's top-level code in this scope, as when the browser starts the worker. */
  run(source: string): void {
    runInNewContext(source, this.#global);
  }

  /**
   * The event types the worker listens for, through `addEventListener` or an
   * `on<type>` handler, sorted.
   */
  listenedEvents(): readonly string[] {
    const types = new Set([
      ...this.#listeners.keys(),
      ...this.#handlers().keys(),
    ]);
    return [...types].sort((a, b) => a.localeCompare(b));
  }

  /**
   * Dispatches one lifecycle event to its listeners, then to its `on<type>`
   * handler, and waits for every promise they passed to `waitUntil`, as the
   * browser does before it moves the worker on.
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
    this.#handlers().get(type)?.(event);
    await Promise.all(pending);
  }

  /** The `on<type>` handlers set through `self.on<type>` or a bare `on<type>`, by event type. */
  #handlers(): ReadonlyMap<string, ExtendableEventListener> {
    const handlers = new Map<string, ExtendableEventListener>();
    // Own property names, not Object.entries: a handler defined as
    // non-enumerable (Object.defineProperty) still answers its event.
    for (const name of Object.getOwnPropertyNames(this.#global)) {
      const type = EVENT_HANDLER_ATTRIBUTE.exec(name)?.[1];
      const value: unknown = Reflect.get(this.#global, name);
      if (type !== undefined && isListener(value)) handlers.set(type, value);
    }
    return handlers;
  }
}

/** A worker script evaluated against the fakes. */
export interface RunningServiceWorker {
  readonly scope: FakeServiceWorkerScope;
  readonly caches: InMemoryCacheStorage;
}

/**
 * Evaluates a worker script in a fresh context whose globals are `self`,
 * `addEventListener` and a fake `caches`. Top-level code runs at once, as when
 * the browser starts the worker; lifecycle events wait for `scope.dispatch`.
 *
 * @param source - the script text, as the server would serve it
 * @param existingCaches - caches already in Cache Storage, for instance an older generation
 * @returns the fakes, to dispatch events and read the caches
 */
export function runServiceWorkerScript(
  source: string,
  existingCaches: readonly string[] = []
): RunningServiceWorker {
  const caches = new InMemoryCacheStorage(existingCaches);
  const scope = new FakeServiceWorkerScope(caches);
  scope.run(source);
  return { scope, caches };
}
