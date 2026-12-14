/**
 * Completing a deck from the collection (I-76): from the deck list, the page proposes an owned card
 * with its reason, and its button puts it in the deck.
 *
 * Scryfall is the stand-in: Sol Ring and Talrand are in its recorded cards.
 *
 * @module e2e/deck-completion
 */
import { test, expect } from "./fixtures";
import { suppressOnboarding } from "./helpers";

test("proposes an owned card for a Commander deck and adds it", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  const name = `Completion ${testInfo.testId}`;
  const deckId = await seededDeck.create({
    name,
    cards: [
      {
        scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
        name: "Talrand, Sky Summoner",
        typeLine: "Legendary Creature — Merfolk Wizard",
        category: "commander",
        colorIdentity: ["U"],
        cmc: 4,
        isCommander: true,
      },
    ],
  });
  await seededCollection.add({
    scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
    name: "Sol Ring",
  });
  await suppressOnboarding(page);

  await page.goto("/decks");
  await page
    .getByRole("link", { name: `Complete ${name} from your collection` })
    .click();
  await page.waitForURL(`**/decks/${deckId}/complete`);
  await expect(
    page.getByRole("heading", { level: 1, name: `Complete ${name}` })
  ).toBeVisible();

  const line = page
    .getByRole("list", { name: "Proposed cards" })
    .getByRole("listitem")
    .filter({ hasText: "Sol Ring" });
  await expect(line.first()).toContainText("Ramp: 0 → 1");
  await testInfo.attach("proposal", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  await page.getByRole("button", { name: "Add Sol Ring" }).click();
  await expect(page.getByText("Sol Ring added to the deck")).toBeVisible();

  const stored = await (await page.request.get(`/api/decks/${deckId}`)).json();
  expect(stored.cards).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: "Sol Ring" })])
  );
});

test("fits a phone in French", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const deckId = await seededDeck.create({
    name: `Phone ${testInfo.testId}`,
    cards: [
      {
        scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
        name: "Talrand, Sky Summoner",
        typeLine: "Legendary Creature — Merfolk Wizard",
        category: "commander",
        colorIdentity: ["U"],
        isCommander: true,
      },
    ],
  });
  await seededCollection.add({
    scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
    name: "Sol Ring",
  });
  await suppressOnboarding(page);

  await page.goto(`/fr/decks/${deckId}/complete`);
  await expect(
    page.getByRole("button", { name: "Ajouter Sol Ring" })
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  await testInfo.attach("phone", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
});
