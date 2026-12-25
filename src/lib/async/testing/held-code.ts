/**
 * Holds back the code of an on-demand part the page creates itself, so a test
 * can read what shows before that code arrives however slow the machine is.
 *
 * The code is still the part's own dynamic `import()`: only its start waits.
 * Where a component takes its part as a prop, `controlledImport` does more: it
 * can also fail the chunk.
 *
 * @module lib/async/testing/held-code
 */
import { vi } from "vitest";
import type { OnDemandPart } from "@/lib/async/on-demand-part";

/**
 * Makes every load of `part` wait, until the returned function is called. The
 * part must not have loaded yet: its code loads once per test file.
 *
 * @param part - the part whose code to hold back
 * @returns lets the code load, now and for the rest of the file
 */
export function holdCode(part: OnDemandPart<unknown>): () => void {
  const released = Promise.withResolvers<void>();
  const load = part.load;
  const held = vi
    .spyOn(part, "load")
    .mockImplementation(() => released.promise.then(load));
  return () => {
    held.mockRestore();
    released.resolve();
  };
}
