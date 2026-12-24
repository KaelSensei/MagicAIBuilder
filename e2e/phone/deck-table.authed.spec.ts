/**
 * The Table view of a deck on a phone (I-37 requirement 2.7): a player who
 * chooses it there keeps it, it scrolls inside its own box with the names in
 * view, the page never scrolls sideways, and its controls are 44 px targets
 * (I-117 requirements 1.3 and 6.1).
 *
 * @module e2e/phone/deck-table.authed
 */
import { expect, test } from "../fixtures";
import {
  fixtureCards,
  openDeckInListView,
  showDeckAs,
  waitForBuilder,
  type DeckSeed,
} from "../helpers";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;

const DECK: DeckSeed = {
  name: "Phone Table",
  cards: [
    ...fixtureCards(6),
    {
      scryfallId: "00000000-0000-4000-8000-000000000941",
      name: "Forest",
      cmc: 0,
      quantity: 8,
      category: "land",
      typeLine: "Basic Land — Forest",
    },
  ],
};

for (const width of [360, 390]) {
  test(
    `the table chosen at ${width} px scrolls in its own box, under a thumb`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      await page.setViewportSize({ width, height: 780 });
      await openDeckInListView(page, deckId);
      await showDeckAs(page, "table");
      await page.reload();
      await waitForBuilder(page);

      const table = page.getByRole("region", { name: "Table view" });
      await expect(table).toBeVisible();
      const box = await table.evaluate((view) => ({
        shown: view.clientWidth,
        whole: view.scrollWidth,
      }));
      expect(box.whole).toBeGreaterThan(box.shown);
      await expectNoHorizontalScroll(page);
      await page.screenshot({ path: testInfo.outputPath("phone-table.png") });

      const name = table.getByRole("button", { name: "Forest", exact: true });
      const category = table.getByRole("combobox", {
        name: "Change category for Forest",
      });
      const add = table.getByRole("button", { name: "Add a copy of Forest" });
      for (const target of [
        name,
        add,
        category,
        table.getByRole("button", { name: "Copies", exact: true }),
        table.getByRole("button", { name: "Remove Forest" }),
      ]) {
        const size = await target.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
        expect(size?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      }

      await add.tap();
      await expect(
        table.getByRole("group", { name: "Copies of Forest" })
      ).toHaveText("9");

      await category.scrollIntoViewIfNeeded();
      const side = await table.boundingBox();
      expect((await name.boundingBox())?.x).toBeCloseTo(side?.x ?? 0, 0);
      await category.selectOption("ramp");
      await expect(
        table.getByRole("button", { name: /^Ramp ?9/ })
      ).toBeVisible();
      await expectNoHorizontalScroll(page);
    }
  );
}
