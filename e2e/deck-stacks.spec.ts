/**
 * The Stacks view of the main deck on a computer (I-37 requirements 2.4 and
 * 2.7): one column per group, whose cards overlap so that each title band
 * shows. Raising a card with the pointer or the keyboard moves nothing, which
 * is measured, because a class name does not prove it. A card changes category
 * from its actions and stays there after a reload, as the view does.
 *
 * @module e2e/deck-stacks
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

/** Twelve creatures, "Fixture Card 0" to "Fixture Card 11", and eight Forests. */
const DECK: DeckSeed = {
  name: "Deck Stacks",
  cards: [
    ...fixtureCards(12),
    {
      scryfallId: "00000000-0000-4000-8000-000000000901",
      name: "Forest",
      cmc: 0,
      quantity: 8,
      category: "land",
      typeLine: "Basic Land — Forest",
    },
  ],
};

const stacks = (page: Page): Locator =>
  page.getByRole("region", { name: "Stacks view" });

/** The button that opens the card's actions. Exact: "Fixture Card 1" also begins "Fixture Card 10". */
const actionsOf = (page: Page, name: string): Locator =>
  page.getByRole("button", { name: `Actions for ${name}`, exact: true });

/** The stack that holds the card. */
const stackOf = (page: Page, name: string): Locator =>
  stacks(page)
    .getByRole("list")
    .filter({ has: actionsOf(page, name) });

/** The card's button, named by its copies and its name. */
const title = (page: Page, name: string, copies = 1): Locator =>
  stacks(page).getByRole("button", { name: `${copies} ${name}`, exact: true });

/** Where each card of the view is, in the order on screen. */
function places(page: Page): Promise<readonly string[]> {
  return stacks(page)
    .getByRole("listitem")
    .evaluateAll((cards) =>
      cards.map((card) => {
        const { x, y, width, height } = card.getBoundingClientRect();
        return [x, y, width, height].map(Math.round).join(" ");
      })
    );
}

/** The card's own box, image included, which stands over the cards below it. */
const frame = (page: Page, name: string): Locator =>
  stacks(page)
    .getByRole("listitem")
    .filter({ has: actionsOf(page, name) })
    .locator("> div");

test.describe("The Stacks view of a deck", () => {
  test.beforeEach(async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create(DECK);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await showDeckAs(page, "stacks");
    await expect(title(page, "Forest", 8)).toBeVisible();
  });

  test("raises a card under the pointer and the focus, and moves no other", async ({
    page,
  }, testInfo) => {
    const atRest = await places(page);
    const scrollHeight = () =>
      stacks(page).evaluate((view) => view.parentElement?.scrollHeight);
    const heightAtRest = await scrollHeight();
    const bandHeight = (await frame(page, "Fixture Card 1").boundingBox())
      ?.height;

    await title(page, "Fixture Card 1").hover();
    await expect
      .poll(
        async () => (await frame(page, "Fixture Card 1").boundingBox())?.height
      )
      .toBeGreaterThan((bandHeight ?? 0) * 3);
    await page.screenshot({ path: testInfo.outputPath("stacks-raised.png") });
    expect(await places(page)).toEqual(atRest);
    expect(await scrollHeight()).toBe(heightAtRest);

    // The raised image lies over the next bands, and lets the pointer reach them.
    await title(page, "Fixture Card 3").hover();
    await expect
      .poll(
        async () => (await frame(page, "Fixture Card 3").boundingBox())?.height
      )
      .toBeGreaterThan((bandHeight ?? 0) * 3);
    await title(page, "Fixture Card 5").focus();
    await expect
      .poll(
        async () => (await frame(page, "Fixture Card 5").boundingBox())?.height
      )
      .toBeGreaterThan((bandHeight ?? 0) * 3);
    expect(await places(page)).toEqual(atRest);
    expect(await scrollHeight()).toBe(heightAtRest);
  });

  test("changes a card's category from the keyboard, saved with the view", async ({
    page,
  }) => {
    const actions = stacks(page).getByRole("button", {
      name: "Actions for Fixture Card 0",
      exact: true,
    });
    await actions.focus();
    await page.keyboard.press("Enter");
    await expect(actions).toHaveAttribute("aria-expanded", "true");
    const saved = page.waitForResponse(
      (response) =>
        response.url().includes("/cards/") &&
        response.request().method() === "PATCH"
    );

    await stacks(page)
      .getByRole("combobox", { name: "Change category for Fixture Card 0" })
      .selectOption("land");

    expect((await saved).ok()).toBe(true);
    await expect(stackOf(page, "Forest").getByRole("listitem")).toHaveCount(2);
    await page.reload();
    await waitForBuilder(page);
    await expect(stackOf(page, "Forest").getByRole("listitem")).toHaveCount(2);
  });

  test("drags a card to another column by its grip", async ({ page }) => {
    const lands = stacks(page).getByRole("button", { name: /^Lands ?\d/ });
    await title(page, "Fixture Card 2").hover();
    await stacks(page)
      .getByRole("button", { name: "Drag Fixture Card 2 to another zone" })
      .hover();
    await page.mouse.down();
    const target = await lands.boundingBox();
    if (!target) throw new Error("the Lands heading has no box");
    await page.mouse.move(
      target.x + target.width / 2,
      target.y + target.height / 2,
      { steps: 12 }
    );
    await page.mouse.up();

    await expect(lands).toContainText("9");
  });

  test("gives way to the list on a screen under 768 px, and comes back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 700, height: 900 });
    await page.getByRole("button", { name: "Deck", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Drag Forest to reorder" })
    ).toBeVisible();
    await expect(stacks(page)).toHaveCount(0);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(title(page, "Forest", 8)).toBeVisible();
  });
});
