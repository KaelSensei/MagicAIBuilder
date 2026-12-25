/**
 * My Decks' first load leaves out what the page shows only after a click
 * (I-71 slice 7, docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and
 * 2.2), as the builder's does (`builder/[deckId]/page.first-load.test.ts`).
 *
 * It walks the static imports from the page (`test/first-load-graph`) and
 * holds that each part in {@link ON_DEMAND} is reached only through its slot's
 * dynamic `import()`. The build's own measure is
 * `scripts/check-bundle-budget.mjs`, in CI.
 */
import { describe, expect, it } from "vitest";
import {
  dynamicTargetsOf,
  staticGraphOf,
  type OnDemandPartFiles,
} from "@/test/first-load-graph";

const PAGE = "src/app/[locale]/decks/page.tsx";

const ON_DEMAND: readonly OnDemandPartFiles[] = [
  {
    file: "src/components/deck/DeckWizard.tsx",
    loadedBy: "src/components/deck/DeckWizardSlot.tsx",
    shown: "after a press on Build with AI",
  },
  {
    file: "src/components/offline/OfflineDeckDialog.tsx",
    loadedBy: "src/components/offline/OfflineDeckDialogSlot.tsx",
    shown: "after a press on Save for offline",
  },
  {
    file: "src/components/offline/OfflineDeckDialog.tsx",
    loadedBy: "src/components/offline/OfflineDeckDialogSlot.tsx",
    shown: "after a press on Save for offline",
  },
];

describe("the My Decks page's first load", () => {
  const firstLoad = staticGraphOf(PAGE);
  const parts = ON_DEMAND.map((part) => part.file);

  it("reaches no part it shows on demand through a static import", () => {
    expect(parts.filter((part) => firstLoad.has(part))).toEqual([]);
  });

  it("loads each of those parts through a dynamic import", () => {
    const loadedOnDemand = dynamicTargetsOf(firstLoad);
    expect(parts.filter((part) => !loadedOnDemand.has(part))).toEqual([]);
  });

  it("holds each module that loads one of those parts", () => {
    const loaders = ON_DEMAND.map((part) => part.loadedBy);
    expect(loaders.filter((loader) => !firstLoad.has(loader))).toEqual([]);
  });
});
