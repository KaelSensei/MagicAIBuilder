/**
 * The pages of a deck someone else built load the Stacks and the Text view only
 * once a reader chooses them (I-71 slice 7,
 * docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and 2.2), and neither
 * page nor view ever loads what edits a deck (I-37 requirement 2.8).
 *
 * It walks the static imports (`test/first-load-graph`). The build's own measure
 * is `scripts/check-bundle-budget.mjs`, in CI.
 */
import { describe, expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

const PAGES = [
  "src/app/[locale]/deck/[id]/page.tsx",
  "src/app/[locale]/share/[token]/page.tsx",
];

const VIEWS = [
  "src/components/deck/ReaderStacksView.tsx",
  "src/components/deck/ReaderTextView.tsx",
];

/** The builder's store, and the parts of its views that write to it or drag. */
const EDITING = [
  "src/lib/deck/store.ts",
  "src/components/deck/DeckCardGroup.tsx",
  "src/components/deck/StackCard.tsx",
  "src/components/deck/StackCardActions.tsx",
  "src/components/deck/StackCardBand.tsx",
  "src/components/deck/TextView.tsx",
  "src/components/deck/TextViewSection.tsx",
];

/**
 * What the builder already has and these pages do not: the bundler would put a
 * part both reach in a file of its own, which makes the builder's first load
 * grow.
 */
const OF_THE_BUILDER = [
  "src/lib/deck/store-factories.ts",
  "src/components/card/LocalizedDeckTextContext.tsx",
];

describe.each(PAGES)("the first load of %s", (page) => {
  const firstLoad = staticGraphOf(page);

  it("leaves both views to a dynamic import", () => {
    const onDemand = dynamicTargetsOf(firstLoad);

    expect(VIEWS.filter((view) => firstLoad.has(view))).toEqual([]);
    expect(VIEWS.filter((view) => !onDemand.has(view))).toEqual([]);
  });
});

it("saves a deck for offline through a dynamic import, on the owner's page only (I-19)", () => {
  const dialog = "src/components/offline/OfflineDeckDialog.tsx";
  const [ownersPage, sharedPage] = PAGES.map(staticGraphOf);

  expect(ownersPage?.has(dialog)).toBe(false);
  expect(dynamicTargetsOf(ownersPage ?? new Map()).has(dialog)).toBe(true);
  expect(dynamicTargetsOf(sharedPage ?? new Map()).has(dialog)).toBe(false);
});

it("leaves the player of a primer's video to a dynamic import (I-36 slice 8)", () => {
  const player = "src/components/profile/PrimerVideoPlayer.tsx";
  const deckPage = staticGraphOf("src/app/[locale]/deck/[id]/page.tsx");

  expect(deckPage.has(player)).toBe(false);
  expect(dynamicTargetsOf(deckPage).has(player)).toBe(true);
});

describe.each([...PAGES, ...VIEWS])("%s", (entry) => {
  it("reaches nothing that edits a deck", () => {
    const reached = staticGraphOf(entry);

    expect(EDITING.filter((file) => reached.has(file))).toEqual([]);
  });
});

describe.each(VIEWS)("%s", (view) => {
  it("brings none of the builder's own modules", () => {
    const reached = staticGraphOf(view);

    expect(OF_THE_BUILDER.filter((file) => reached.has(file))).toEqual([]);
  });
});
