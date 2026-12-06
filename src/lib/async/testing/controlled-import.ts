/**
 * A dynamic `import()` that the test settles by hand, as a chunk request that
 * lands or fails: each call waits until the test resolves or rejects it. It
 * stands in for the import an on-demand part is created with
 * (`onDemandPart`), so a test can hold a part's code back, fail it, and see
 * whether a retry imports again.
 *
 * @module lib/async/testing/controlled-import
 */

/** One call of the import, waiting for the test to settle it. */
export interface PendingImport<T> {
  /** Lands the chunk with this code. */
  readonly resolve: (code: T) => void;
  /** Fails the chunk request. */
  readonly reject: (error: Error) => void;
}

/** The import function, and the calls made to it so far, oldest first. */
export interface ControlledImport<T> {
  readonly importCode: () => Promise<T>;
  readonly calls: readonly PendingImport<T>[];
}

/** An import whose calls all wait until the test settles them. */
export function controlledImport<T>(): ControlledImport<T> {
  const calls: PendingImport<T>[] = [];
  return {
    importCode: () =>
      new Promise<T>((resolve, reject) => {
        calls.push({ resolve, reject });
      }),
    calls,
  };
}

/** The error a browser gives when a chunk request fails, as webpack words it. */
export function aChunkLoadError(): Error {
  const error = new Error("Loading chunk 4414 failed.");
  error.name = "ChunkLoadError";
  return error;
}
