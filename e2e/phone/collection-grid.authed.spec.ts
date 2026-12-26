/**
 * The collection page's grid and its set filter on a phone (I-06): a card's
 * controls stand under its image, always shown, as 44 px targets (I-117
 * requirements 1.3 and 6.1). They showed on hover only, which a finger cannot do.
 * A long name is read in full, in the grid and in the list.
 *
 * @module e2e/phone/collection-grid.authed
 */
import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;

const BEARS = "00000000-0000-4000-8000-000000000631";
/** One long word, which the narrow tile has to break. */
const LONG_NAME = "Asmoranomardicadaistinaculdacar";
const LONG_NAME_PRINTING = "00000000-0000-4000-8000-000000000632";

const SCRYFALL_CARDS = [
  { id: BEARS, name: "Grizzly Bears", set: "10e", set_name: "Tenth Edition" },
  {
    id: LONG_NAME_PRINTING,
    name: LONG_NAME,
    set: "mh2",
    set_name: "Modern Horizons 2",
  },
];

/**
 * The long name on screen is as wide as its box: an ellipsis would hide the
 * rest. A grid tile without an image writes the name twice; both count.
 */
async function expectLongNameReadInFull(page: Page): Promise<void> {
  const names = page
    .getByText(LONG_NAME, { exact: true })
    .filter({ visible: true });
  await expect(names).not.toHaveCount(0);
  const hiddenWidths = await names.evaluateAll((elements) =>
    elements.map((element) => element.scrollWidth - element.clientWidth)
  );
  expect(Math.max(...hiddenWidths)).toBeLessThanOrEqual(0);
}

for (const width of [360, 390]) {
  test(
    `the collection's grid and its sets are under a thumb at ${width} px`,
    { tag: "@phone" },
    async ({ page, seededCollection }, testInfo) => {
      await seededCollection.add({
        scryfallId: BEARS,
        name: "Grizzly Bears",
        quantity: 3,
      });
      await seededCollection.add({
        scryfallId: LONG_NAME_PRINTING,
        name: LONG_NAME,
        foil: true,
      });
      await page.route("https://api.scryfall.com/cards/collection", (route) =>
        route.fulfill({
          json: { object: "list", not_found: [], data: SCRYFALL_CARDS },
        })
      );
      await page.setViewportSize({ width, height: 780 });
      await page.goto("/collection");
      // The rows come once React runs the page: a tap made before does nothing.
      await expect(page.getByRole("spinbutton")).toHaveCount(2);
      await expectLongNameReadInFull(page);
      await expectNoHorizontalScroll(page);
      await page.getByRole("button", { name: "Grid view" }).tap();

      const controls = page.getByRole("group", {
        name: "Actions for Grizzly Bears",
      });
      await expect(controls).toHaveCSS("opacity", "1");
      const increase = controls.getByRole("button", {
        name: "Increase Grizzly Bears quantity",
      });
      for (const target of [
        increase,
        controls.getByRole("button", {
          name: "Decrease Grizzly Bears quantity",
        }),
        controls.getByRole("spinbutton"),
        controls.getByRole("button", { name: "Art" }),
        controls.getByRole("button", { name: "Decks using Grizzly Bears" }),
        controls.getByRole("button", {
          name: "Remove Grizzly Bears from collection",
        }),
      ]) {
        const size = await target.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
        expect(size?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      }
      // A control wider than its tile would lie over the next card's.
      const tile = await controls.boundingBox();
      const last = await increase.boundingBox();
      expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual(
        (tile?.x ?? 0) + (tile?.width ?? 0) + 1
      );
      await expectLongNameReadInFull(page);
      await expectNoHorizontalScroll(page);
      await controls.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: testInfo.outputPath("phone-collection-grid.png"),
      });

      await increase.tap();
      await expect(controls.getByRole("spinbutton")).toHaveValue("4");

      await page.getByRole("button", { name: "Set: All sets" }).tap();
      const sets = page.getByRole("dialog", { name: "Show one set" });
      const horizons = sets.getByRole("button", { name: /^Modern Horizons 2/ });
      await expect(horizons).toBeVisible();
      // The dialog grows into place, so its rows measure less until it settles.
      await expect
        .poll(async () => (await horizons.boundingBox())?.height)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
      await page.screenshot({
        path: testInfo.outputPath("phone-collection-sets.png"),
      });
      await horizons.tap();

      await expect(controls).toHaveCount(0);
      await expect(
        page.getByRole("spinbutton", {
          name: `Quantity owned for ${LONG_NAME}`,
        })
      ).toBeVisible();
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath("phone-collection-one-set.png"),
      });
      const everySet = page.getByRole("button", { name: "Show every set" });
      const size = await everySet.boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect(size?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      await everySet.tap();
      await expect(controls).toBeVisible();
    }
  );
}
