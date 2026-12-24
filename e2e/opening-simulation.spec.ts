/**
 * The simulated opening hands in the builder (I-21 slices 2 to 5): the player opens the section,
 * runs it with a seed, reads the figures, and gets the same ones again with the same seed; chooses
 * a keep rule; and compares the deck with a version saved before a change. The unit tests check
 * the figures and the verdicts against exact chances; this spec proves that the builder mounts the
 * section on the saved deck and on its real snapshots, that a reload does not change a seed's
 * result, and that the figures fit a phone.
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

const PHONE = { width: 390, height: 844 } as const;

/** 36 basic Forests in one row (CR 903.5b: a basic land is exempt from the singleton rule). */
const FORESTS: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-100000000036",
  name: "Forest",
  typeLine: "Basic Land — Forest",
  category: "land",
  colorIdentity: [],
  quantity: 36,
};

/** A second basic land, added after the deck was saved. */
const ISLANDS: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-100000000037",
  name: "Island",
  typeLine: "Basic Land — Island",
  category: "land",
  colorIdentity: [],
  quantity: 10,
};

/** Opens the section; its button is there before the deck's cards are. */
async function openSimulation(
  page: Page,
  { lands, cards } = { lands: 36, cards: 99 }
): Promise<void> {
  const button = page.getByRole("button", { name: "Simulated Opening Hands" });
  // The section reads the deck once its cards have loaded: the seed field waits for them.
  await button.click();
  await expect(page.getByRole("textbox", { name: "Seed" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByText(
      `${lands} of the ${cards} cards in the library count as lands`,
      {
        exact: false,
      }
    )
  ).toBeVisible({ timeout: 30_000 });
}

/** Runs the simulation with a seed and waits for its result. */
async function runWith(
  page: Page,
  seed: string,
  sentence = `10,000 games simulated with seed ${seed}.`
): Promise<void> {
  await page.getByRole("textbox", { name: "Seed" }).fill(seed);
  await page.getByRole("button", { name: "Run the simulation" }).click();
  await expect(page.getByText(sentence, { exact: true })).toBeVisible({
    timeout: 30_000,
  });
}

/** Checks that a table lies within a phone's width, and that the page does not scroll sideways. */
async function expectToFitPhone(page: Page, table: Locator): Promise<void> {
  const box = await table.boundingBox();
  if (box === null) throw new Error("The table is hidden.");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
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
  await page.setViewportSize(PHONE);
  await page.reload();
  await waitForBuilder(page);
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await openSimulation(page);
  await runWith(page, SEED);
  await expect(handsKept(page)).toHaveText(figures, { useInnerText: true });
  await expectToFitPhone(page, handsKept(page));
  await page.screenshot({ path: testInfo.outputPath("simulation-phone.png") });
});

test("a bracket's keep rule changes which hands are kept, and is written beside the figures", async ({
  page,
  seededDeck,
}, testInfo) => {
  test.setTimeout(90_000);
  const deckId = await seededDeck.create({
    name: "Keep Rules",
    cards: [FORESTS, ...fixtureCards(63)],
  });
  await suppressOnboarding(page);
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);
  await openSimulation(page);
  await runWith(page, SEED);
  const byLands = await handsKept(page).innerText();

  await page
    .getByRole("combobox", { name: "Keep rule" })
    .selectOption({ label: "Bracket 4: High-Power" });
  await expect(
    page.getByText("not played with the settings chosen above", {
      exact: false,
    })
  ).toBeVisible();
  // Without cheap ramp, bracket 4 sends every first seven back.
  await expect(
    page
      .getByRole("table", { name: "Lands a hand of seven is kept with" })
      .getByRole("row", { name: /^None/ })
  ).toContainText("never kept");
  await runWith(page, SEED);
  await expect(
    page.getByText(
      "Played by the keep rule “Bracket 4: High-Power”, with more than two players."
    )
  ).toBeVisible();
  await expect(handsKept(page)).not.toHaveText(byLands, {
    useInnerText: true,
  });
  await handsKept(page).scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("keep-rule.png") });

  await page.setViewportSize(PHONE);
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  const rule = page.getByRole("table", {
    name: "Lands a hand of seven is kept with",
  });
  await rule.scrollIntoViewIfNeeded();
  await expectToFitPhone(page, rule);
  await page.screenshot({ path: testInfo.outputPath("keep-rule-phone.png") });
});

test("the deck is compared with a version saved before ten lands were added", async ({
  page,
  request,
  seededDeck,
}, testInfo) => {
  test.setTimeout(90_000);
  const deckId = await seededDeck.create({
    name: "Before And After",
    cards: [FORESTS, ...fixtureCards(63)],
  });
  const saved = await request.post(`/api/decks/${deckId}/snapshots`, {
    data: { name: "36 lands" },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  const added = await request.post(`/api/decks/${deckId}/cards`, {
    data: ISLANDS,
  });
  expect(added.ok(), await added.text()).toBe(true);

  await suppressOnboarding(page);
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);
  await openSimulation(page, { lands: 46, cards: 109 });
  const versions = page.getByRole("combobox", { name: "Compare with" });
  const version = await versions
    .getByRole("option", { name: /^36 lands \(/ })
    .getAttribute("value");
  await versions.selectOption(version);
  await expect(
    page.getByRole("button", { name: "Run the simulation" })
  ).toBeEnabled();
  await runWith(
    page,
    SEED,
    `10,000 games simulated with seed ${SEED} for each of the two lists.`
  );

  await expect(
    page.getByText(
      /^This deck differs from “36 lands” on \d+ figures out of 7\./
    )
  ).toBeVisible();
  const drops = page.getByRole("table", {
    name: "A land to play every turn, side by side",
  });
  await expect(
    drops.getByRole("rowgroup").filter({ hasText: "Turn 5: at least 5 lands" })
  ).toContainText(/More often with this deck: \+\d+\.\d points/);
  await drops.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("comparison.png") });

  await page.setViewportSize(PHONE);
  await page.getByRole("button", { name: "Stats", exact: true }).click();
  await drops.scrollIntoViewIfNeeded();
  await expectToFitPhone(page, drops);
  await page.screenshot({ path: testInfo.outputPath("comparison-phone.png") });
});
