/**
 * A deck's theme is saved with the deck (I-102 slice 2): the player names a
 * handle, saves it, and finds it again after a reload, on a computer and on a
 * phone's width. The deck's Rule 0 sheet then shows it with the same count
 * (slice 5), under the calculated bracket. The sheet has two halves only where
 * one panel fills a window of about 480 to 767 px, such as a small phone held
 * sideways: from 768 px up the panel is 300 px wide.
 *
 * @module e2e/saved-theme.spec
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  showPhoneStatistics,
  suppressOnboarding,
  waitForBuilder,
} from "./helpers";
import { DRAGON_DECK, expectPanelFits } from "./theme-alternatives";

/** Opens the deck, then its Theme panel, and returns the deck's details. */
async function openThemePanel(
  page: Page,
  deckId: string,
  isPhone: boolean
): Promise<Locator> {
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);
  if (isPhone) await showPhoneStatistics(page);
  const details = page.getByRole("region", { name: "Deck details" });
  await details.getByRole("button", { name: "Theme", exact: true }).click();
  return details;
}

for (const { width, height, isPhone, isTwoHalves } of [
  { width: 1280, height: 900, isPhone: false, isTwoHalves: false },
  { width: 700, height: 900, isPhone: true, isTwoHalves: true },
  { width: 390, height: 844, isPhone: true, isTwoHalves: false },
]) {
  test(`a player saves a theme and finds it after a reload, ${width} px wide`, async ({
    page,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DRAGON_DECK);
    await suppressOnboarding(page);
    await page.setViewportSize({ width, height });

    const details = await openThemePanel(page, deckId, isPhone);
    await expect(
      details.getByText("No theme is saved with this deck.")
    ).toBeVisible();
    await details
      .getByRole("textbox", { name: "Value of handle 1" })
      .fill("Dragon");
    await details.getByRole("checkbox", { name: "Count basic lands" }).check();
    const save = details.getByRole("button", { name: "Save theme" });
    await save.click();
    await expect(
      details.getByText("This theme is saved with the deck.")
    ).toBeVisible();

    const reopened = await openThemePanel(page, deckId, isPhone);

    await expect(
      reopened.getByRole("textbox", { name: "Value of handle 1" })
    ).toHaveValue("Dragon");
    await expect(
      reopened.getByRole("checkbox", { name: "Count basic lands" })
    ).toBeChecked();
    await expect(reopened.getByText("2 of 3 cards on theme")).toBeVisible();
    await expect(
      reopened.getByText("This theme is saved with the deck.")
    ).toBeVisible();
    await expectPanelFits(save);
    await save.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath(`saved-theme-${width}.png`),
    });

    await reopened.getByRole("button", { name: "Rule 0 sheet" }).click();
    const counted = reopened.getByRole("complementary", { name: "Your theme" });
    await expect(counted).toContainText(
      "Creature type: Dragon; 2 of 3 cards on theme"
    );
    await expectPanelFits(counted);
    const bracket = reopened.getByRole("complementary", {
      name: "Calculated bracket",
    });
    const [themeBox, bracketBox, speedBox] = await Promise.all(
      [
        counted,
        bracket,
        reopened.getByRole("combobox", { name: "Intended speed" }),
      ].map((part) => part.boundingBox())
    );
    if (!themeBox || !bracketBox || !speedBox) {
      throw new Error("The sheet's halves are not on the page.");
    }
    expect(themeBox.x).toBeCloseTo(bracketBox.x, 0);
    expect(themeBox.y).toBeGreaterThan(bracketBox.y);
    expect(themeBox.x > speedBox.x + speedBox.width).toBe(isTwoHalves);
    await counted.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath(`rule-zero-theme-${width}.png`),
    });
  });
}
