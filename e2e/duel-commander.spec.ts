/**
 * A Duel Commander deck from its creation to its first hand (I-42 slice 3): the format is picked on
 * My Decks, the builder names it, and the playtest starts at 20 life with no free mulligan
 * (https://www.duelcommander.org/rules/duelcommander_comprehensiverules/, rules 401.1 and 401.2,
 * read 2026-12-24).
 *
 * @module e2e/duel-commander
 */
import { test, expect } from "./fixtures";
import {
  addCardsThroughApi,
  fixtureCards,
  suppressOnboarding,
} from "./helpers";

test("a deck created in Duel Commander is named so, and its playtest starts at 20 life", async ({
  page,
  request,
  seededDeck,
}, testInfo) => {
  await suppressOnboarding(page);
  await page.goto("/decks");
  const main = page.getByRole("main");
  await main
    .getByRole("combobox", { name: "New deck format" })
    .selectOption({ label: "Duel Commander" });
  await main
    .getByRole("button", { name: "New Deck", exact: true })
    .first()
    .click();
  await page.waitForURL(/\/builder\/[^/]+$/);
  const deckId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  seededDeck.adopt(deckId);

  await addCardsThroughApi(request, deckId, fixtureCards(20));
  await page.reload();
  await expect(
    page
      .getByRole("region", { name: "Deck summary" })
      .getByText("Duel Commander", { exact: true })
  ).toBeVisible();

  // Opened before the cards arrive, the playtest would deal a short hand (see playtest.spec.ts).
  await page
    .getByRole("toolbar", { name: "Deck view" })
    .getByRole("button", { name: "List view" })
    .click();
  await expect(
    page.getByRole("button", { name: "Move Fixture Card 0 to Considering" })
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Playtest", exact: true }).click();
  await page.getByRole("button", { name: /draw opening hand/i }).click();
  // The figure with its caption: a bare "20" is also a turn, a step and a count on this page.
  await expect(
    page.locator("div").filter({ hasText: /^20\s*Life total$/ })
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("duel-commander.png") });

  // CR 103.5: the first mulligan already costs a card, since the game has two players.
  await page.getByRole("button", { name: /^mulligan/i }).click();
  await expect(
    page.getByRole("group", { name: /choose 1 card to put on the bottom/i })
  ).toBeVisible();
});
