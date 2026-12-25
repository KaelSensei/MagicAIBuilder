/**
 * The builder on a tablet held upright, 768 px wide: two panels side by side,
 * the search and the deck or the deck and its stats (I-117 requirement 3.4),
 * and one panel on a phone.
 *
 * The panels are measured: jsdom applies no CSS, so the unit tests only see
 * the classes.
 *
 * @module e2e/phone/builder-tablet.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  fixtureCards,
  openDeckInListView,
  waitForBuilder,
  type DeckSeed,
} from "../helpers";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;
const TABLET = { width: 768, height: 1024 } as const;
/** The same tablet, turned: the three panels of `lg`. */
const TABLET_TURNED = { width: 1024, height: 768 } as const;
const PHONE = { width: 390, height: 844 } as const;

const DECK: DeckSeed = { name: "Tablet Panels", cards: fixtureCards(40) };

/** The words the checks look for, by the prefix of the locale's addresses. */
const WORDS = {
  "": {
    control: "Panels on screen",
    searchPair: "Search and deck",
    statsPair: "Deck and stats",
    bySet: "By Set",
    details: "Deck details",
    main: /^Main \(/,
    remove: (name: string) => `Remove ${name}`,
  },
  "/fr": {
    control: "Panneaux affichés",
    searchPair: "Recherche et deck",
    statsPair: "Deck et stats",
    bySet: "Par édition",
    details: "Détails du deck",
    main: /^Principal \(/,
    remove: (name: string) => `Retirer ${name}`,
  },
} as const;

type LocalePrefix = keyof typeof WORDS;
const LOCALE_PREFIXES: readonly LocalePrefix[] = ["", "/fr"];

/** One thing of each panel, and the control that picks the pair. */
function builderParts(page: Page, prefix: LocalePrefix) {
  const words = WORDS[prefix];
  const control = page.getByRole("group", { name: words.control });
  return {
    control,
    searchPair: control.getByRole("button", { name: words.searchPair }),
    statsPair: control.getByRole("button", { name: words.statsPair }),
    search: page.getByRole("button", { name: words.bySet, exact: true }),
    deck: page.getByRole("button", { name: words.main }),
    stats: page.getByRole("region", { name: words.details }),
  };
}

/** Asserts `left` ends before `right` starts, both inside the window. */
async function expectSideBySide(left: Locator, right: Locator): Promise<void> {
  await expect(left).toBeInViewport();
  await expect(right).toBeInViewport();
  // The panels slide in as the builder opens.
  await expect(async () => {
    const leftBox = await left.boundingBox();
    const rightBox = await right.boundingBox();
    const leftEnd = (leftBox?.x ?? 0) + (leftBox?.width ?? Infinity);
    expect(leftEnd).toBeLessThanOrEqual(rightBox?.x ?? 0);
  }).toPass({ timeout: 10_000 });
}

/** Asserts a name shows with none of it cut. */
async function expectWhole(name: Locator): Promise<void> {
  await expect(name).toBeInViewport();
  const isCut = await name.evaluate(
    (text) =>
      text.scrollWidth > text.clientWidth ||
      text.scrollHeight > text.clientHeight + 1
  );
  expect(isCut, "the name is cut").toBe(false);
}

for (const prefix of LOCALE_PREFIXES) {
  test(
    `a tablet shows two panels of ${prefix}/builder/[id], and keeps the pair chosen`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      await page.setViewportSize(TABLET);
      await openDeckInListView(page, deckId);
      await page.goto(`${prefix}/builder/${deckId}`);
      const parts = builderParts(page, prefix);
      const words = WORDS[prefix];

      await expectSideBySide(parts.search, parts.deck);
      await expect(parts.stats).toBeHidden();
      // The row that holds the card's remove button: its name shows elsewhere too.
      await expectWhole(
        page
          .getByRole("button", { name: words.remove("Fixture Card 0") })
          .locator("xpath=..")
          .getByText("Fixture Card 0", { exact: true })
      );
      await expectWhole(
        page
          .getByRole("heading", { level: 1 })
          .getByText(DECK.name, { exact: true })
      );
      await expect(parts.searchPair).toHaveAttribute("aria-pressed", "true");
      for (const button of [parts.searchPair, parts.statsPair]) {
        const box = await button.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      }
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath("tablet-search-and-deck.png"),
      });

      await parts.statsPair.focus();
      await page.keyboard.press("Enter");

      await expectSideBySide(parts.deck, parts.stats);
      await expect(parts.search).toBeHidden();
      await expect(parts.statsPair).toBeFocused();
      await expect(parts.statsPair).toHaveAttribute("aria-pressed", "true");
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath("tablet-deck-and-stats.png"),
      });

      await page.reload();
      await expectSideBySide(parts.deck, parts.stats);
      await expect(parts.search).toBeHidden();
    }
  );
}

test(
  "turning a tablet keeps the search typed, its focus and the deck's scroll",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create(DECK);
    await page.setViewportSize(TABLET);
    await openDeckInListView(page, deckId);
    await waitForBuilder(page);
    const parts = builderParts(page, "");
    await parts.statsPair.tap();

    await page.setViewportSize(TABLET_TURNED);
    await expect(parts.control).toBeHidden();
    await expectSideBySide(parts.search, parts.deck);
    await expectSideBySide(parts.deck, parts.stats);
    const field = page.getByRole("textbox", { name: /search/i });
    await field.fill("elves");
    const row = page.getByRole("button", { name: /^Remove / }).last();
    await row.scrollIntoViewIfNeeded();

    for (const viewport of [TABLET, PHONE, TABLET]) {
      await page.setViewportSize(viewport);
      await expect(field).toBeFocused();
      await expect(field).toHaveValue("elves");
      await expect(field).toBeInViewport();
      await expectNoHorizontalScroll(page);
    }
    // The phone hid the deck; its list comes back where it was.
    await expect(parts.deck).toBeInViewport();
    await expect(row).toBeInViewport();
  }
);
