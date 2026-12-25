/**
 * On-theme alternatives on a computer (I-102 slice 4): an off-theme card's
 * query is read before it runs, a card found joins the main deck, and the undo
 * takes it out again, both after a reload.
 *
 * @module e2e/theme-alternatives.spec
 */
import { expect, test } from "./fixtures";
import { getThroughApi, suppressOnboarding, waitForBuilder } from "./helpers";
import {
  answerAlternatives,
  DRAGON_DECK,
  expectPanelFits,
} from "./theme-alternatives";

test("a player finds an on-theme card for a role, adds it and takes it back", async ({
  page,
  request,
  seededDeck,
}, testInfo) => {
  const deckId = await seededDeck.create(DRAGON_DECK);
  const savedDeck = async () =>
    (await getThroughApi(request, `/api/decks/${deckId}`)).text();
  const queries = await answerAlternatives(page);
  await suppressOnboarding(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/builder/${deckId}`);
  await waitForBuilder(page);

  const details = page.getByRole("region", { name: "Deck details" });
  await details.getByRole("button", { name: "Theme", exact: true }).click();
  await details
    .getByRole("textbox", { name: "Value of handle 1" })
    .fill("Dragon");
  await details
    .getByRole("button", {
      name: "Find on-theme alternatives for Arcane Signet",
    })
    .click();

  await expect(details.getByText(/^\(t:dragon OR .*id<=RG/)).toBeVisible();
  expect(queries).toEqual([]);
  await details.getByRole("button", { name: "Run this query" }).click();

  const list = details.getByRole("list", {
    name: "On-theme cards for Arcane Signet",
  });
  await expect(list.getByRole("listitem")).toContainText([
    "Three Tree Mascot",
    "Gadrak, the Crown-Scourge",
    "Patron of the Arts",
  ]);
  await expect(list.getByRole("listitem").first()).toBeFocused();
  expect(queries).toHaveLength(1);

  await list.getByRole("button", { name: "Add Three Tree Mascot" }).click();
  const undo = list.getByRole("button", {
    name: "Undo adding Three Tree Mascot",
  });
  await expect(undo).toBeVisible();
  await expect(details.getByText("3 of 4 cards on theme")).toBeVisible();
  await expect.poll(savedDeck).toContain("Three Tree Mascot");
  expect(await savedDeck()).toContain("Arcane Signet");
  await expectPanelFits(undo);
  await list.evaluate((cards) => cards.scrollIntoView({ block: "center" }));
  await page.screenshot({
    path: testInfo.outputPath("theme-alternatives-desktop.png"),
  });

  await undo.click();
  await expect(details.getByText("2 of 3 cards on theme")).toBeVisible();
  await expect.poll(savedDeck).not.toContain("Three Tree Mascot");
});
