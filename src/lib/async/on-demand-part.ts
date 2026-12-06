/**
 * The code of a part of a page that loads on demand, in a chunk of its own,
 * and where its load stands (I-71 slice 7).
 *
 * Framework-free: a slot module creates one per part with the part's dynamic
 * `import()`, and React reads it through `useOnDemandPart`. `next/dynamic`
 * wraps `React.lazy`, which keeps a failed import for the page's lifetime and
 * throws it to the route's error screen on every render; here the outcome is
 * state instead, so the part can say it failed in its own place and a later
 * load imports again. The bundler drops a failed chunk from its cache, so
 * that import requests the chunk anew.
 *
 * A failed load is reported through `logger.error` (Sentry), as the app's
 * error boundaries report theirs.
 *
 * @module lib/async/on-demand-part
 */
import { logger } from "@/lib/logger";

/** Where the load of a part's code stands. */
export type OnDemandState<T> =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly value: T }
  | { readonly status: "failed" };

/** The code of one on-demand part, loaded at most once at a time. */
export interface OnDemandPart<T> {
  /**
   * Loads the code, unless it has arrived or is on its way; after a failed
   * load, imports it again. Settles once that load settles and never rejects:
   * a failure is a state.
   */
  readonly load: () => Promise<void>;
  /** Calls `onChange` after each change of state; returns the unsubscribe. */
  readonly subscribe: (onChange: () => void) => () => void;
  /** The current state, the same object until it changes. */
  readonly state: () => OnDemandState<T>;
}

const IDLE: OnDemandState<never> = { status: "idle" };
const LOADING: OnDemandState<never> = { status: "loading" };
const FAILED: OnDemandState<never> = { status: "failed" };

/**
 * The code of one part, which `importCode` loads.
 *
 * @param name - names the part in the error report
 * @param importCode - the part's dynamic `import()`; it rejects when the chunk
 *   request fails (a dropped connection, a deploy that removed the chunk)
 */
export function onDemandPart<T>(
  name: string,
  importCode: () => Promise<T>
): OnDemandPart<T> {
  let current: OnDemandState<T> = IDLE;
  let pending: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const settle = (next: OnDemandState<T>): void => {
    current = next;
    for (const listener of listeners) listener();
  };

  const start = async (): Promise<void> => {
    settle(LOADING);
    const outcome = await importCode().then(
      (value): OnDemandState<T> => ({ status: "ready", value }),
      (error: unknown): OnDemandState<T> => {
        const report = error instanceof Error ? error : String(error);
        logger.error(report, "OnDemandPart", { part: name });
        return FAILED;
      }
    );
    pending = null;
    settle(outcome);
  };

  return {
    load: () => {
      if (current.status === "ready") return Promise.resolve();
      pending ??= start();
      return pending;
    },
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    state: () => current,
  };
}
