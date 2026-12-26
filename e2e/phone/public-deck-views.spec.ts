/**
 * The Stacks and Text views of a public deck on a phone, for a visitor (I-37
 * requirements 2.7 and 2.8): the stacks once chosen there, scrolling in their
 * own box, a card opened by a tap, and the text, copied by a tap. The page never
 * scrolls sideways (I-117 requirement 1.3).
 *
 * @module e2e/phone/public-deck-views
 */
import { expect, test } from "../fixtures";
import { chooseReaderView, suppressOnboarding } from "../helpers";
import { expectNoHorizontalScroll } from "./phone-gate";
import { seedPublishedDeck } from "./phone-seeds";

const TOUCH_TARGET = 44;

for (const width of [360, 390]) {
  test(
    `a public deck as stacks and as text at ${width} px`,
    { tag: "@phone" },
    async ({ page, request, seededDeck }, testInfo) => {
      const deckId = await seedPublishedDeck({ request, seededDeck });
      await suppressOnboarding(page);
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/deck/${deckId}`);

      const stacksChoice = page.getByRole("button", { name: "Stacks view" });
      const target = await stacksChoice.boundingBox();
      expect(target?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect(target?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);

      await chooseReaderView(page, "Stacks view");
      const stacks = page.getByRole("region", { name: "Stacks view" });
      const mountains = stacks.getByRole("button", { name: "35 Mountain" });
      await mountains.tap();
      await expect(mountains).toHaveAttribute("aria-expanded", "true");
      expect((await mountains.boundingBox())?.height).toBeGreaterThanOrEqual(
        TOUCH_TARGET - 1
      );
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`public-stacks-${width}.png`),
      });

      await page.reload();
      await expect(mountains).toBeVisible();

      await chooseReaderView(page, "Text view");
      const text = page.getByRole("region", { name: "Text view" });
      const copy = text.getByRole("button", { name: "Copy the list" });
      expect((await copy.boundingBox())?.height).toBeGreaterThanOrEqual(
        TOUCH_TARGET
      );
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`public-text-${width}.png`),
      });
    }
  );
}
