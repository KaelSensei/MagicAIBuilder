/**
 * The Table view of the main deck on a computer (I-37 requirement 2.5): the
 * headings sort the deck, copies and category change in place and come back
 * after a reload, one undo gives a card its category back and the next one its
 * copies, and the headings stay in view while the lines scroll, which only a
 * browser can tell.
 *
 * @module e2e/deck-table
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

/** Forty creatures, "Fixture Card 0" to "Fixture Card 39", and eight Forests. */
const DECK: DeckSeed = {
  name: "Deck Table",
  cards: [
    ...fixtureCards(40),
    {
      scryfallId: "00000000-0000-4000-8000-000000000931",
      name: "Forest",
      cmc: 0,
      quantity: 8,
      category: "land",
      typeLine: "Basic Land — Forest",
    },
  ],
};

const table = (page: Page): Locator =>
  page.getByRole("region", { name: "Table view" });

const heading = (page: Page, name: string): Locator =>
  table(page).getByRole("columnheader", { name, exact: true });

/** The names of the cards, from the top of the table. */
const names = (page: Page): Locator =>
  table(page).locator("[data-deck-card] > th");

/** The line of a card. Exact: "Fixture Card 1" also begins "Fixture Card 10". */
const line = (page: Page, name: string): Locator =>
  table(page)
    .locator("[data-deck-card]")
    .filter({ has: page.getByRole("button", { name, exact: true }) });

const categoryOf = (page: Page, name: string): Locator =>
  table(page).getByRole("combobox", {
    name: `Change category for ${name}`,
    exact: true,
  });

/** Waits for the answer to the next change of a card. */
const cardSaved = (page: Page) =>
  page.waitForResponse(
    (response) =>
      response.url().includes("/cards/") &&
      response.request().method() === "PATCH"
  );

test.describe("The Table view of a deck", () => {
  test.beforeEach(async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create(DECK);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await showDeckAs(page, "table");
    await expect(line(page, "Forest")).toBeVisible();
  });

  test("sorts by a heading, and the other way round at a second press", async ({
    page,
  }) => {
    const copies = heading(page, "Copies");
    await copies.getByRole("button").click();
    await expect(copies).toHaveAttribute("aria-sort", "ascending");
    await expect(names(page).last()).toHaveText("Forest");

    await copies.getByRole("button").click();
    await expect(copies).toHaveAttribute("aria-sort", "descending");
    await expect(names(page).first()).toHaveText("Forest");
  });

  test("changes copies and a category in place, then undoes the category and the copies", async ({
    page,
  }) => {
    const raised = cardSaved(page);
    await line(page, "Forest").hover();
    await table(page)
      .getByRole("button", { name: "Add a copy of Forest" })
      .click();
    expect((await raised).ok()).toBe(true);
    await expect(
      line(page, "Forest").getByRole("group", { name: "Copies of Forest" })
    ).toHaveText("9");

    const filed = cardSaved(page);
    await categoryOf(page, "Fixture Card 0").selectOption("ramp");
    expect((await filed).ok()).toBe(true);
    await expect(
      table(page).getByRole("button", { name: /^Ramp ?1/ })
    ).toBeVisible();

    const undone = cardSaved(page);
    // The deck's own shortcut, away from the list, which keeps its keys.
    await line(page, "Fixture Card 0")
      .getByRole("button", { name: "Fixture Card 0", exact: true })
      .focus();
    await page.keyboard.press("ControlOrMeta+z");
    expect((await undone).ok()).toBe(true);
    await expect(categoryOf(page, "Fixture Card 0")).toHaveValue("creature");
    await expect(
      line(page, "Forest").getByRole("group", { name: "Copies of Forest" })
    ).toHaveText("9");

    const lowered = cardSaved(page);
    await page.keyboard.press("ControlOrMeta+z");
    expect((await lowered).ok()).toBe(true);

    await page.reload();
    await waitForBuilder(page);
    await expect(
      line(page, "Forest").getByRole("group", { name: "Copies of Forest" })
    ).toHaveText("8");
    await expect(categoryOf(page, "Fixture Card 0")).toHaveValue("creature");
  });

  test("keeps the headings and the names in view while it scrolls", async ({
    page,
  }, testInfo) => {
    await page.screenshot({ path: testInfo.outputPath("table.png") });
    const atRest = await heading(page, "Copies").boundingBox();

    await table(page).evaluate((box) => box.scrollTo({ top: 400 }));

    await expect
      .poll(() => table(page).evaluate((box) => box.scrollTop))
      .toBe(400);
    expect((await heading(page, "Copies").boundingBox())?.y).toBe(atRest?.y);

    const side = await table(page).boundingBox();
    await table(page).evaluate((box) =>
      box.scrollTo({ left: box.scrollWidth })
    );
    expect((await heading(page, "Name").boundingBox())?.x).toBe(side?.x);
    await page.screenshot({ path: testInfo.outputPath("table-scrolled.png") });
  });

  test("goes from line to line with the arrow keys", async ({ page }) => {
    const nameOf = (name: string) =>
      table(page).getByRole("button", { name, exact: true });
    await nameOf("Fixture Card 0").focus();

    await page.keyboard.press("ArrowDown");
    await expect(nameOf("Fixture Card 1")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(categoryOf(page, "Fixture Card 1")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(nameOf("Fixture Card 1")).toBeFocused();
  });
});
