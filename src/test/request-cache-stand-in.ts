/**
 * A stand-in for React's `cache()` that keeps answers for one request, for
 * tests that count what a whole server render reads.
 *
 * Why: React gives a server request one memory of the reads wrapped in
 * `cache()`, so a page and its `generateMetadata` share them. Vitest resolves
 * React's client build, where `cache()` hands the read back untouched: a count
 * would show every shared read twice. This one shares them, keyed by the read
 * and its arguments, as React does
 * (https://react.dev/reference/react/cache, read 2026-12-26).
 *
 * ```ts
 * vi.mock(import("react"), async (importOriginal) => {
 *   const { cache } = await import("@/test/request-cache-stand-in");
 *   return { ...(await importOriginal()), cache };
 * });
 * ```
 *
 * Arguments are compared by `Object.is`, so an object built anew is a new
 * read, here as in React.
 *
 * @module test/request-cache-stand-in
 */
import type { cache as reactCache } from "react";

/** One answered call: a value, or the promise of one. */
interface KeptAnswer {
  readonly args: readonly unknown[];
  readonly answer: unknown;
}

let answersByRead = new Map<object, KeptAnswer[]>();

function sameArguments(
  left: readonly unknown[],
  right: readonly unknown[]
): boolean {
  return (
    left.length === right.length &&
    left.every((value, index) => Object.is(value, right[index]))
  );
}

/** The stand-in for `cache`: one answer per read and arguments, until {@link startRequest}. */
export const cache: typeof reactCache = (read) =>
  new Proxy(read, {
    apply: (target, thisArg, args: unknown[]) => {
      const kept = answersByRead.get(target) ?? [];
      const known = kept.find((entry) => sameArguments(entry.args, args));
      if (known) return known.answer;
      const answer: unknown = Reflect.apply(target, thisArg, args);
      answersByRead.set(target, [...kept, { args, answer }]);
      return answer;
    },
  });

/** Forgets every answer, as the next request does. */
export function startRequest(): void {
  answersByRead = new Map();
}
