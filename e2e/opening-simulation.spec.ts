/**
 * The simulated opening hands in the builder (I-21 slices 2 and 3): the player opens the section,
 * runs it with a seed, reads the figures, and gets the same ones again with the same seed. The
 * unit tests check the figures against exact chances; this spec proves that the builder mounts the
 * section on the saved deck, that a reload does not change a seed's result, and that the figures
 * fit a phone.
 *
 * @module e2e/opening-simulation
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  fixtureCards,
  suppressOnboarding,
  waitForBuilder,
  type DeckCardSeed,
} from "./helpers";

const SEED = "482913";

/** 36 basic Forests in one row (CR 903.5b: a basic land is exempt from the singleton rule). */
const FORESTS: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-100000000036",
  name: "Forest",
  typeLine: "Basic Land — Forest",
  category: "land",
  colorIdentity: [],
  quantity: 36,
};

/** Opens the section; its button is there before the deck's cards are. */
async function openSimulation(page: Page): Promise<void> {
  const button = page.getByRole("button", { name: "Simulated Opening Hands" });
  // The section reads the deck once its cards have loaded: the seed field waits for them.
  await button.click();
  await expect(page.getByRole("textbox", { name: "Seed" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByText("36 of the 99 cards in the library count as lands", {
      exact: false,
    })
  ).toBeVisible({ timeout: 30_000 });
}

/** Runs the simulation with a seed and waits for its result. */
async function runWith(page: Page, seed: string): Promise<void> {
  await page.getByRole("textbox", { name: "Seed" }).fill(seed);
  await page.getByRole("button", { name: "Run the simulation" }).click();
  await expect(
    page.getByText(`10,000 games simulated with seed ${seed}.`)
  ).toBeVisible({ timeout: 30_000 });
}

/** The table of the hands kept, by its caption. */
function handsKept(page: Page): Locator {
  return page.getByRole("table", { name: "Hands kept" });
}

test("the same seed gives the same simulated figures, after a reload and on a phone too", async ({
  page,
  seededDeck,
}, testInfo) => {
  // Seeding posts 64 card rows one by one, then two page loads each wait for the cards.
  test.setTimeout(90_000);
  const deckId = await seededDeck.create({
    name: "Seeded Opening",
    cards: [FORESTS, ...fixtureCards(63)],
  });
  await suppressOnboarding(page);
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);

  await openSimulation(page);
  await runWith(page, SEED);
  await expect(
    handsKept(page).getByRole("row", { name: /First seven cards/ })
  ).toContainText(/\d+\.\d% to \d+\.\d%/);
  await expect(
    page
      .getByRole("table", { name: "A land to play every turn" })
      .getByRole("row", { name: /Turn 5/ })
  ).toContainText(/\d+\.\d%/);
  const figures = await handsKept(page).innerText();
  await handsKept(page).scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("simulation.png") });

  await runWith(page, "7");
  await expect(handsKept(page)).not.toHaveText(figures, {
    useInnerText: true,
  });

  // The rows of a saved deck come back in no fixed order; the seed must not depend on it.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await openSimulation(page);
  await runWith(page, SEED);
  await expect(handsKept(page)).toHaveText(figures, { useInnerText: true });
  const table = await handsKept(page).boundingBox();
  if (table === null) throw new Error("The table of the hands kept is hidden.");
  expect(table.x).toBeGreaterThanOrEqual(0);
  expect(table.x + table.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("simulation-phone.png") });
});
