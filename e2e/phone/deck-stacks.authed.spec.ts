/**
 * The Stacks view of a deck on a phone (I-37 requirement 2.7): a player who
 * chooses it there keeps it, its columns scroll inside their own box, the page
 * never scrolls sideways, and a card's actions are 44 px targets (I-117
 * requirements 1.3 and 6.1).
 *
 * @module e2e/phone/deck-stacks.authed
 */
import { expect, test } from "../fixtures";
import {
  fixtureCards,
  openDeckInListView,
  showDeckAs,
  waitForBuilder,
  type DeckCardSeed,
  type DeckSeed,
} from "../helpers";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;

/** One card in each of these groups: more columns than a phone shows. */
const OTHER_GROUPS: readonly DeckCardSeed[] = [
  "land",
  "ramp",
  "draw",
  "removal",
].map((category, index) => ({
  scryfallId: `00000000-0000-4000-8000-00000000091${index}`,
  name: `Stack ${category}`,
  category,
}));

const DECK: DeckSeed = {
  name: "Phone Stacks",
  cards: [...fixtureCards(6), ...OTHER_GROUPS],
};

for (const width of [360, 390]) {
  test(
    `the stacks chosen at ${width} px scroll in their own box, under a thumb`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      await page.setViewportSize({ width, height: 780 });
      await openDeckInListView(page, deckId);
      await showDeckAs(page, "stacks");
      await page.reload();
      await waitForBuilder(page);

      const stacks = page.getByRole("region", { name: "Stacks view" });
      await expect(stacks).toBeVisible();
      const box = await stacks.evaluate((view) => ({
        shown: view.clientWidth,
        whole: view.scrollWidth,
      }));
      expect(box.whole).toBeGreaterThan(box.shown);
      await expectNoHorizontalScroll(page);

      const actions = stacks.getByRole("button", {
        name: "Actions for Fixture Card 2",
        exact: true,
      });
      await actions.tap();
      const remove = stacks.getByRole("button", {
        name: "Remove Fixture Card 2",
        exact: true,
      });
      for (const target of [
        actions,
        remove,
        stacks.getByRole("combobox", {
          name: "Change category for Fixture Card 2",
        }),
      ]) {
        const size = await target.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
        expect(size?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      }
      await page.screenshot({ path: testInfo.outputPath("phone-stacks.png") });

      await remove.tap();
      await expect(actions).toHaveCount(0);
      await expectNoHorizontalScroll(page);
    }
  );
}
