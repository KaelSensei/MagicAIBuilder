/**
 * A precon's page leaves out what a press loads (I-71 slice 7, 2.1), as the
 * builder's does (`builder/[deckId]/page.first-load.test.ts`): the opening of a
 * copy brings the deck store and the card lookup with it. And the lists of the
 * catalogue stay on the server.
 */
import { describe, expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

const OPENING = "src/lib/precon/open-working-copy.ts";
const SAVING = "src/lib/collection/precon-box/save-box.ts";

describe("the precon page's first load", () => {
  const button = staticGraphOf("src/components/precon/OpenPreconButton.tsx");
  const changes = staticGraphOf("src/components/precon/PreconChanges.tsx");

  it("reaches the opening of a copy through a dynamic import only", () => {
    expect(button.has(OPENING)).toBe(false);
    expect(dynamicTargetsOf(button).has(OPENING)).toBe(true);
  });

  it("reaches the write of a box to the collection through a dynamic import only", () => {
    const bought = staticGraphOf("src/components/precon/BoughtPrecon.tsx");

    expect(bought.has(SAVING)).toBe(false);
    expect(dynamicTargetsOf(bought).has(SAVING)).toBe(true);
    expect(bought.has("src/lib/collection/store.ts")).toBe(false);
  });

  it("carries neither the deck store nor the published lists", () => {
    const reached = [...button.keys(), ...changes.keys()];

    expect(
      reached.filter(
        (file) =>
          file === "src/lib/deck/store.ts" ||
          file.startsWith("src/lib/precon/foundations-commander/")
      )
    ).toEqual([]);
  });
});
