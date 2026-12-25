/**
 * The builder's bracket audit names the category of each of the deck's Game Changers (I-48
 * slice 14). The categories come from the app's own `GET /api/rules/commander`.
 *
 * @module e2e/bracket-audit-categories
 */
import { test, expect } from "./fixtures";
import { suppressOnboarding } from "./helpers";

const GAME_CHANGERS = ["Cyclonic Rift", "Drannith Magistrate", "Mana Vault"];

test("groups the deck's Game Changers under Wizards' categories, on a phone too", async ({
  page,
  seededDeck,
}, testInfo) => {
  const deckId = await seededDeck.create({
    name: "Audit Categories",
    cards: GAME_CHANGERS.map((name, index) => ({
      scryfallId: `00000000-0000-4000-8000-00000000081${index}`,
      name,
    })),
  });
  await suppressOnboarding(page);
  await page.goto(`/fr/builder/${deckId}`);

  await page
    .getByRole("button", {
      name: "Comment cette estimation est-elle obtenue ?",
    })
    .click();
  const audit = page.getByRole("dialog", {
    name: "Audit de l'estimation du bracket",
  });
  const row = audit.getByRole("listitem", { name: "Game Changers" });
  // The two checks below are soft: without the row, the test stops here.
  await expect(row).toBeVisible();
  await expect
    .soft(row.getByRole("listitem", { name: "Perturbation (2)" }))
    .toContainText("Drannith Magistrate");
  await expect
    .soft(row.getByRole("listitem", { name: "Mana rapide permanent (1)" }))
    .toContainText("Mana Vault");

  await page.setViewportSize({ width: 390, height: 844 });
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath("audit-categories-390.png"),
    animations: "disabled",
  });
});
