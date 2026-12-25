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
 * `waitUntil` is still unfinished when `dispatch` returns. Cache Storage is
 * `InMemoryCacheStorage` (`cache-storage-fake.ts`), which the page's own code
 * is tested against too, and the test decides what the network answers.
 *
 * @module test/service-worker-fake
 */
import { runInNewContext } from "node:vm";
import { InMemoryCacheStorage } from "./cache-storage-fake";

/** The lifecycle events a test can send; a request goes through `request`. */
export type ServiceWorkerLifecycleEvent = "install" | "activate";

/** The part of `ExtendableEvent` a worker uses. */
export interface FakeExtendableEvent {
  waitUntil(work: PromiseLike<unknown>): void;
}

/** The part of `FetchEvent` a worker uses. */
interface FakeFetchEvent extends FakeExtendableEvent {
  readonly request: FakeWorkerRequest;
  respondWith(answer: Response | PromiseLike<Response>): void;
}

type ExtendableEventListener = (
  event: FakeExtendableEvent | FakeFetchEvent
) => void;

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

/** The site the worker is served from. */
export const WORKER_ORIGIN = "https://app.test";

/** Answers a request as the network would, or rejects as a lost connection does. */
export type FakeNetwork = (request: FakeWorkerRequest) => Promise<Response>;

/** The network of a device with no connection. */
export const NO_CONNECTION: FakeNetwork = () =>
  Promise.reject(new TypeError("Failed to fetch"));

/** The part of `Request` a worker reads. */
export interface FakeWorkerRequest {
  readonly url: string;
  readonly method: string;
  readonly mode: string;
}

/**
 * What a worker did with a request: it left it to the browser, or it answered
 * it, with a response or with the network's own failure.
 */
export type WorkerAnswer =
  | { readonly kind: "leftToBrowser" }
  | { readonly kind: "answered"; readonly response: Response }
  | { readonly kind: "failed"; readonly error: unknown };

/**
 * The worker's global scope, as the test sees it: it holds the worker's
 * listeners and lets a test dispatch lifecycle events.
 */
export class FakeServiceWorkerScope {
  readonly #listeners = new Map<string, ExtendableEventListener[]>();
  /** The worker's global object. `self` points back at it, as in a browser. */
  readonly #global: Record<string, unknown>;

  #skippedWaiting = false;

  /**
   * @param caches - the Cache Storage the worker sees as `caches`
   * @param network - what the worker's `fetch` reaches
   */
  constructor(caches: InMemoryCacheStorage, network: FakeNetwork) {
    this.#global = {
      caches,
      fetch: network,
      URL,
      Response,
      location: new URL(`${WORKER_ORIGIN}/offline-sw.js`),
      skipWaiting: () => {
        this.#skippedWaiting = true;
        return Promise.resolve();
      },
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

  /** Whether the worker asked to replace the one before it at once. */
  skippedWaiting(): boolean {
    return this.#skippedWaiting;
  }

  /**
   * Sends one request through the worker's `fetch` listeners.
   *
   * @param path - the address, relative to {@link WORKER_ORIGIN} or absolute
   * @param options - how the page asks; a plain GET for a page's file by default
   * @returns what the worker did with it
   */
  async request(
    path: string,
    options: { readonly method?: string; readonly mode?: string } = {}
  ): Promise<WorkerAnswer> {
    const answers: PromiseLike<Response>[] = [];
    const event: FakeFetchEvent = {
      request: {
        url: new URL(path, WORKER_ORIGIN).href,
        method: options.method ?? "GET",
        mode: options.mode ?? "no-cors",
      },
      waitUntil: () => undefined,
      respondWith: (answer) => {
        answers.push(Promise.resolve(answer));
      },
    };
    for (const listener of this.#listeners.get("fetch") ?? []) listener(event);
    const [answer] = answers;
    if (answer === undefined) return { kind: "leftToBrowser" };
    try {
      return { kind: "answered", response: await answer };
    } catch (error) {
      return { kind: "failed", error };
    }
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
 * `addEventListener`, a fake `caches` and a fake `fetch`. Top-level code runs
 * at once, as when the browser starts the worker; events wait for
 * `scope.dispatch` and `scope.request`.
 *
 * @param source - the script text, as the server would serve it
 * @param device - the caches already in Cache Storage, by name or whole, and
 *   the network, which is down unless given
 * @returns the fakes, to dispatch events and read the caches
 */
export function runServiceWorkerScript(
  source: string,
  device: {
    readonly caches?: InMemoryCacheStorage | readonly string[];
    readonly network?: FakeNetwork;
  } = {}
): RunningServiceWorker {
  const { caches: held = [], network = NO_CONNECTION } = device;
  const caches =
    held instanceof InMemoryCacheStorage
      ? held
      : new InMemoryCacheStorage(held);
  const scope = new FakeServiceWorkerScope(caches, network);
  scope.run(source);
  return { scope, caches };
}
