import "@testing-library/jest-dom";
import { vi } from "vitest";
// The runtime Scryfall queue never waits under tests; see the module's header.
import "@/test/unpaced-scryfall-queue";

// A dialog is on screen in the tick that opens it, not fading in; see the module's header.
vi.mock(import("framer-motion"), async (importOriginal) => {
  const { withSettledEntries } = await import("@/test/settled-motion");
  return withSettledEntries(await importOriginal());
});
