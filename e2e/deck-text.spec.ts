/**
 * The Text view of a deck on a computer (I-37 requirement 2.6): the names in
 * columns, a copy that holds what the view shows, and a printed page with the
 * text alone. Print media is emulated: only a browser applies the print style,
 * so no unit test can tell that the app around the text does not print.
 *
 * @module e2e/deck-text
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  fixtureCards,
  showDeckAs,
  suppressOnboarding,
  waitForBuilder,
  type DeckSeed,
} from "./helpers";

/**
 * Three creatures, "Fixture Card 0" to "Fixture Card 2", eight Forests, and two Islands aside:
 * Commander takes several copies of a basic land only (CR 903.5b).
 */
const DECK: DeckSeed = {
  name: "Deck Text",
  cards: [
    ...fixtureCards(3),
    {
      scryfallId: "00000000-0000-4000-8000-000000000921",
      name: "Forest",
      cmc: 0,
      quantity: 8,
      category: "land",
      typeLine: "Basic Land — Forest",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000922",
      name: "Island",
      cmc: 0,
      quantity: 2,
      category: "land",
      typeLine: "Basic Land — Island",
      zone: "sideboard",
    },
  ],
};

const text = (page: Page): Locator =>
  page.getByRole("region", { name: "Text view" });

/** Presses Copy, waits for its answer, and returns what the clipboard holds. */
async function copyList(page: Page): Promise<string> {
  await text(page).getByRole("button", { name: "Copy the list" }).click();
  await expect(
    text(page).getByRole("button", { name: "Copied" })
  ).toBeVisible();
  return page.evaluate(() => navigator.clipboard.readText());
}

test.describe("The Text view of a deck", () => {
  test.beforeEach(async ({ page, context, seededDeck }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const deckId = await seededDeck.create(DECK);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await showDeckAs(page, "text");
    await expect(
      text(page).getByRole("listitem").filter({ hasText: "Forest" })
    ).toBeVisible();
  });

  test("copies the whole deck, then only what the filter keeps", async ({
    page,
  }) => {
    const lands = text(page).getByRole("button", { name: /^Lands/ });
    await lands.click();
    await expect(lands).toHaveAttribute("aria-expanded", "false");

    expect(await copyList(page)).toBe(
      [
        "Deck",
        "8 Forest",
        "1 Fixture Card 0",
        "1 Fixture Card 1",
        "1 Fixture Card 2",
        "",
        "Sideboard",
        "2 Island",
      ].join("\n")
    );

    const find = page.getByRole("button", { name: "Find a card", exact: true });
    await find.click();
    await expect(find).toHaveAttribute("aria-expanded", "true");
    await page
      .getByRole("searchbox", { name: "Name, type or rules text" })
      .fill("fixture card 1");
    await expect(text(page)).toContainText("1 of 11 cards");
    expect(await copyList(page)).toBe("Deck\n1 Fixture Card 1");
  });

  test("prints the text alone, black on white, in both themes", async ({
    page,
  }, testInfo) => {
    const paper = page.locator("[data-deck-print]");
    await expect(paper).toBeHidden();

    for (const theme of ["dark", "light"]) {
      await page.evaluate(
        (name) => document.documentElement.setAttribute("data-theme", name),
        theme
      );
      await page.emulateMedia({ media: "print" });
      await expect(paper).toBeVisible();
      await expect(paper.getByRole("heading", { level: 1 })).toHaveText(
        "Deck Text"
      );
      await expect(paper).toContainText("Commander · 11 cards");
      await expect(paper).toContainText("2 Island");
      await expect(text(page)).toBeHidden();
      const ink = await paper.evaluate((sheet) => ({
        color: getComputedStyle(sheet).color,
        page: getComputedStyle(document.body).backgroundColor,
        others: [...document.body.children].filter(
          (child) => child !== sheet && child.getClientRects().length > 0
        ).length,
      }));
      expect(ink).toEqual({
        color: "rgb(0, 0, 0)",
        page: "rgb(255, 255, 255)",
        others: 0,
      });
      await page.screenshot({
        path: testInfo.outputPath(`printed-${theme}.png`),
      });
      await page.emulateMedia({ media: "screen" });
    }
  });

  test("comes back after a reload, and offers no selection", async ({
    page,
  }) => {
    await page.reload();
    await waitForBuilder(page);
    await expect(text(page)).toBeVisible();
    const select = page.getByRole("button", {
      name: "Select several",
      exact: true,
    });
    await expect(select).toHaveCount(0);

    await showDeckAs(page, "list");
    await expect(select).toBeVisible();
  });
});
