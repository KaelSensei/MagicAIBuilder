/**
 * The public deck page and the builder offer the embed code (I-36 slice 3)
 * without putting its dialog in their first load, which `perf-budgets.json`
 * caps (I-71 slice 7).
 *
 * It walks the static imports from each page (`test/first-load-graph`); the
 * build's own measure is `scripts/check-bundle-budget.mjs`, in CI.
 */
import { describe, expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

/** What only the dialog, or the menu that leads to it, needs. */
const EMBED_CODE = [
  "src/components/deck/share-menu.ts",
  "src/components/deck/SharePopoverPanel.tsx",
  "src/components/deck/OwnerEmbedDialogSlot.tsx",
  "src/components/deck/EmbedDeckDialog.tsx",
  "src/components/deck/OwnerEmbedDialog.tsx",
  "src/components/deck/EmbedSnippetPanel.tsx",
  "src/lib/embed/embed-snippet.ts",
  "src/lib/embed/embed-options.ts",
];

describe.each([
  {
    page: "src/app/[locale]/deck/[id]/page.tsx",
    entry: "src/components/deck/EmbedDeckDialog.tsx",
  },
  {
    // The share menu brings its own panel in the same chunk.
    page: "src/app/[locale]/builder/[deckId]/page.tsx",
    entry: "src/components/deck/share-menu.ts",
  },
])("the first load of $page", ({ page, entry }) => {
  const firstLoad = staticGraphOf(page);

  it("holds none of the embed dialog's code", () => {
    expect(EMBED_CODE.filter((file) => firstLoad.has(file))).toEqual([]);
  });

  it("reaches it through a dynamic import", () => {
    expect(dynamicTargetsOf(firstLoad).has(entry)).toBe(true);
  });
});
