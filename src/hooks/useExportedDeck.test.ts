/** The name a reader's export takes on a shown build (I-55 9.2). */
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { useExportedDeck } from "./useExportedDeck";

it("names the file after the build on screen, and after the deck on its main build", () => {
  const deck = { name: "Atraxa counters", cards: [] };
  const shownBuild = {
    slug: "table-b2",
    name: "Table B2",
    description: null,
    changes: [],
  };

  expect(renderHook(() => useExportedDeck(deck)).result.current).toBe(deck);
  expect(
    renderHook(() => useExportedDeck({ ...deck, shownBuild })).result.current
      .name
  ).toBe("Atraxa counters - Table B2");
});
