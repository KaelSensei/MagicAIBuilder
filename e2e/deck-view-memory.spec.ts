/**
 * The builder remembers how a player looks at a deck (I-37 slice 2): the list
 * or grid, the cards per row and the folded groups come back after a reload
 * (requirements 2.2 and 3.1). The grid shows the same group headings as the
 * list (2.3), and a heading stays on screen while its cards scroll, on a
 * desktop and on a phone (3.2). The search results' own list or grid comes
 * back too.
 *
 * The heading's place is measured, because a class name does not prove that a
 * heading sticks: the scroll container's padding moves the point it sticks at.
 *
 * @module e2e/deck-view-memory
 */
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  deckCardRow,
  fixtureCards,
  openDeckInListView,
  suppressOnboarding,
  waitForBuilder,
  type DeckSeed,
} from "./helpers";

const FOREST_ID = "00000000-0000-4000-8000-000000000401";

/** Thirty creatures, more than a screen of rows, and eight Forests. */
const LONG_DECK: DeckSeed = {
  name: "Deck View Memory",
  cards: [
    ...fixtureCards(30),
    {
      scryfallId: FOREST_ID,
      name: "Forest",
      manaCost: "",
      cmc: 0,
      quantity: 8,
      zone: "main",
      category: "land",
      typeLine: "Basic Land — Forest",
      colorIdentity: [],
    },
  ],
};

/** The deck panel's toolbar; the search panel has its own "List view" button. */
function deckToolbar(page: Page): Locator {
  return page.getByRole("toolbar", { name: "Deck view" });
}

/** A group's heading, which folds and opens the group. */
function groupHeading(page: Page, label: string): Locator {
  return page.getByRole("button", { name: new RegExp(`^${label} ?\\d`) });
}

/** Reloads the builder and touches nothing, so only what it remembers shows. */
async function reloadBuilder(page: Page): Promise<void> {
  await page.reload();
  await waitForBuilder(page);
}

/**
 * How far `heading` sits below the visible top of the area that scrolls it, in
 * CSS pixels: 0 when it is stuck to the top.
 */
function distanceFromScrollTop(heading: Locator): Promise<number> {
  return heading.evaluate((node) => {
    let scroller = node.parentElement;
    while (scroller && getComputedStyle(scroller).overflowY !== "auto") {
      scroller = scroller.parentElement;
    }
    const top = scroller?.getBoundingClientRect().top ?? Number.NaN;
    return node.getBoundingClientRect().top - top;
  });
}

test.describe("The builder remembers the deck's view", () => {
  test("opens a reloaded deck in the list view the player left", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await openDeckInListView(page, deckId);

    await reloadBuilder(page);

    await expect(
      deckToolbar(page).getByRole("button", { name: "List view" })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(groupHeading(page, "Lands")).toBeVisible();
  });

  test("keeps the number of cards per row after a reload", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    const threePerRow = deckToolbar(page).getByRole("button", {
      name: "3 cards per row",
    });
    await threePerRow.click();

    await reloadBuilder(page);

    await expect(threePerRow).toHaveAttribute("aria-pressed", "true");
  });

  test("lists the search results as rows again after a reload", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    const listView = page
      .getByRole("group", { name: "Result view" })
      .getByRole("button", { name: "List view" });
    await page.getByTestId("search-input").fill("lightning bolt");
    await listView.click();

    await reloadBuilder(page);
    await page.getByTestId("search-input").fill("lightning bolt");

    await expect(listView).toHaveAttribute("aria-pressed", "true", {
      timeout: 15000,
    });
  });

  test("keeps a folded group folded after a reload, then folds and opens them all", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await openDeckInListView(page, deckId);
    await groupHeading(page, "Lands").click();
    await expect(deckCardRow(page, "Forest")).toHaveCount(0);

    await reloadBuilder(page);

    await expect(groupHeading(page, "Lands")).toHaveAttribute(
      "aria-expanded",
      "false"
    );
    await expect(groupHeading(page, "Lands")).toContainText("8");
    await expect(deckCardRow(page, "Forest")).toHaveCount(0);
    await expect(deckCardRow(page, "Fixture Card 0")).toBeVisible();

    await page.getByRole("button", { name: "Collapse all" }).click();
    await expect(deckCardRow(page, "Fixture Card 0")).toHaveCount(0);

    await page.getByRole("button", { name: "Expand all" }).click();
    await expect(deckCardRow(page, "Fixture Card 0")).toBeVisible();
    await expect(deckCardRow(page, "Forest")).toBeVisible();
  });

  test("folds the grid's groups, under the headings the list shows", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await expect(groupHeading(page, "Lands")).toContainText("8");
    await expect(groupHeading(page, "Creatures")).toContainText("30");

    await groupHeading(page, "Lands").click();

    await expect(deckCardRow(page, "Forest")).toHaveCount(0);
    await expect(deckCardRow(page, "Fixture Card 0")).toBeAttached();
  });

  for (const { view, handle } of [
    { view: "List view", handle: "Drag Fixture Card 0 to reorder" },
    { view: "Grid view", handle: "Drag Fixture Card 0 to another zone" },
  ]) {
    test(`drops a dragged card on a folded group (${view})`, async ({
      page,
      seededDeck,
    }) => {
      const deckId = await seededDeck.create(LONG_DECK);
      await openDeckInListView(page, deckId);
      await deckToolbar(page).getByRole("button", { name: view }).click();
      const lands = groupHeading(page, "Lands");
      await lands.click();
      await expect(lands).toHaveAttribute("aria-expanded", "false");
      const saved = page.waitForResponse(
        (response) =>
          response.url().includes(`/api/decks/${deckId}/cards/`) &&
          response.request().method() === "PATCH"
      );

      await page.getByRole("button", { name: handle }).hover();
      await page.mouse.down();
      const target = await lands.boundingBox();
      if (!target) throw new Error("the folded heading has no box");
      await page.mouse.move(
        target.x + target.width / 2,
        target.y + target.height / 2,
        { steps: 12 }
      );
      await page.mouse.up();

      expect((await saved).ok()).toBe(true);
      await expect(lands).toContainText("9");
      await expect(deckCardRow(page, "Fixture Card 0")).toHaveCount(0);
    });
  }

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    for (const view of ["List view", "Grid view"] as const) {
      test(`keeps a group's heading in view while its cards scroll at ${viewport.width} px (${view})`, async ({
        page,
        seededDeck,
      }) => {
        await page.setViewportSize(viewport);
        const deckId = await seededDeck.create(LONG_DECK);
        await openDeckInListView(page, deckId);
        await deckToolbar(page).getByRole("button", { name: view }).click();
        const heading = groupHeading(page, "Creatures");
        await expect(heading).toBeVisible();

        await deckCardRow(page, "Fixture Card 9").scrollIntoViewIfNeeded();

        // Not `ratio: 1`: on a fraction of a pixel, the browser reports 0.997
        // for a heading in full view. The distance below is the strict check.
        await expect(heading).toBeInViewport({ ratio: 0.95 });
        expect(Math.abs(await distanceFromScrollTop(heading))).toBeLessThan(1);
      });
    }
  }
});
