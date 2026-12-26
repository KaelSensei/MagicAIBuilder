import "@testing-library/jest-dom";
import { configure } from "@testing-library/react";
import { vi } from "vitest";
// The runtime Scryfall queue never waits under tests; see the module's header.
import "@/test/unpaced-scryfall-queue";

// A dialog is on screen in the tick that opens it, not fading in; see the module's header.
vi.mock(import("framer-motion"), async (importOriginal) => {
  const { withSettledEntries } = await import("@/test/settled-motion");
  return withSettledEntries(await importOriginal());
});

// `findBy*` and `waitFor` give up after one second by default. A page test that
// waits for a panel loaded on demand passed that second on a loaded GitHub
// runner while the page was right (PRs #2356 and #2368, 2026-12-26). They stop
// as soon as what they wait for is there, so only a failing wait lasts longer.
configure({ asyncUtilTimeout: 5_000 });
