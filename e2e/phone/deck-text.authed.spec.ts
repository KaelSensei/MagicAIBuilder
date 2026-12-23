/**
 * The Text view of a deck on a phone (I-37 requirement 2.6): it stays the view
 * the player chose, the page never scrolls sideways, and its controls are 44 px
 * targets (I-117 requirements 1.3 and 6.1).
 *
 * @module e2e/phone/deck-text.authed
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

/** The longest name of a printed card outside the joke sets, beside short ones. */
const DECK: DeckSeed = {
  name: "Phone Text",
  cards: [
    ...fixtureCards(6),
    {
      scryfallId: "00000000-0000-4000-8000-000000000931",
      name: "Asmoranomardicadaistinaculdacar",
      manaCost: "{2}{W/U}{W/U}{B/R}{B/R}",
      category: "creature",
    },
  ],
};

for (const width of [360, 390]) {
  test(
    `the text at ${width} px fits the page, under a thumb`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      await page.setViewportSize({ width, height: 780 });
      await openDeckInListView(page, deckId);
      await showDeckAs(page, "text");
      await page.reload();
      await waitForBuilder(page);

      const text = page.getByRole("region", { name: "Text view" });
      await expect(text).toBeVisible();
      const cost = text.getByRole("button", { name: "Show mana costs" });
      const price = text.getByRole("button", { name: "Show prices" });
      await cost.tap();
      await expect(cost).toHaveAttribute("aria-pressed", "true");
      await price.tap();
      await expect(price).toHaveAttribute("aria-pressed", "true");
      await expectNoHorizontalScroll(page);

      const group = text.getByRole("button", { name: /^Creatures/ });
      for (const target of [
        text.getByRole("button", { name: "Copy the list" }),
        text.getByRole("button", { name: "Print" }),
        cost,
        price,
        group,
      ]) {
        const size = await target.boundingBox();
        expect(size?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
        expect(size?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      }
      await page.screenshot({ path: testInfo.outputPath("phone-text.png") });

      await group.tap();
      await expect(group).toHaveAttribute("aria-expanded", "false");
      await expect(text.getByRole("listitem")).toHaveCount(0);
    }
  );
}
