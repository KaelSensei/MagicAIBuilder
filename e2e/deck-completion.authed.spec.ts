/**
 * Completing a deck from the collection (I-76): from the deck list, the page proposes an owned card
 * with its reason, and its button puts it in the deck. One button adds the whole proposal after
 * saving the deck, and takes it back as long as the deck has not changed since (8.1, 8.2). A card
 * can be swapped for another owned one, or skipped, before anything is written (7.1).
 *
 * Scryfall is the stand-in: every card named here is in its recorded cards.
 *
 * @module e2e/deck-completion
 */
import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  deleteCollectionCardsThroughApi,
  getThroughApi,
  suppressOnboarding,
  type DeckCardSeed,
} from "./helpers";

const TALRAND: DeckCardSeed = {
  scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
  category: "commander",
  colorIdentity: ["U"],
  cmc: 4,
  isCommander: true,
};

/** Every row of the stored deck as `quantity name`, by name. */
async function storedRows(
  request: APIRequestContext,
  deckId: string
): Promise<readonly string[]> {
  const deck: { cards: readonly { name: string; quantity: number }[] } = await (
    await getThroughApi(request, `/api/decks/${deckId}`)
  ).json();
  return deck.cards.map(({ name, quantity }) => `${quantity} ${name}`).sort();
}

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

test("adds the whole proposal at once, takes it back, and never drops a later change", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  const deckId = await seededDeck.create({
    name: `Whole proposal ${testInfo.testId}`,
    cards: [TALRAND],
  });
  await seededCollection.add({
    scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
    name: "Sol Ring",
  });
  await suppressOnboarding(page);
  await page.goto(`/decks/${deckId}/complete`);
  const addAll = page.getByRole("button", {
    name: /^Add 1 card and \d+ basic lands$/,
  });
  const islands = /(\d+) basic/.exec((await addAll.textContent()) ?? "")?.[1];
  const completed = [
    "1 Sol Ring",
    "1 Talrand, Sky Summoner",
    `${islands} Island`,
  ].sort();

  await addAll.click();
  await expect(
    page.getByText(`Added to the deck: 1 card and ${islands} basic lands.`)
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual(completed);
  const snapshots: readonly { name: string }[] = await (
    await getThroughApi(page.request, `/api/decks/${deckId}/snapshots`)
  ).json();
  expect(snapshots.map(({ name }) => name)).toEqual([
    expect.stringMatching(
      /^Before completion · \d{4}-\d\d-\d\d \d\d:\d\d UTC$/
    ),
  ]);
  await testInfo.attach("whole proposal added", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByText("Undone: the deck is back as it was saved.")
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual([
    "1 Talrand, Sky Summoner",
  ]);

  await addAll.click();
  await expect(page.getByText(/^Added to the deck: 1 card/)).toBeVisible();
  const later = await page.request.post(`/api/decks/${deckId}/cards`, {
    data: {
      scryfallId: "00000000-0000-4000-8000-00000000c0de",
      name: "Added Elsewhere",
      typeLine: "Artifact",
      colorIdentity: [],
    },
  });
  expect(later.ok()).toBe(true);

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByText(/^The deck has changed since the cards were added/)
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual(
    [...completed, "1 Added Elsewhere"].sort()
  );
});

/** 97 Islands leave two slots: Solemn Simulacrum takes ramp, Counterspell takes removal. */
const TWO_SLOTS: readonly DeckCardSeed[] = [
  TALRAND,
  {
    scryfallId: "1335d293-3dd2-4f13-bd2c-22181f4528ee",
    name: "Island",
    typeLine: "Basic Land — Island",
    category: "land",
    quantity: 97,
  },
];
const OWNED = [
  {
    scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
    name: "Sol Ring",
  },
  {
    scryfallId: "daafd816-f7c1-4630-9e5c-a1e5db570a35",
    name: "Solemn Simulacrum",
  },
  {
    scryfallId: "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
    name: "Counterspell",
  },
];

test("swaps one card, skips another, and writes exactly what is left on screen", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  const deckId = await seededDeck.create({
    name: `Choices ${testInfo.testId}`,
    cards: TWO_SLOTS,
  });
  for (const card of OWNED) await seededCollection.add(card);
  await suppressOnboarding(page);
  await page.goto(`/decks/${deckId}/complete`);
  await expect(page.getByRole("button", { name: "Add 2 cards" })).toBeVisible();

  const ramp = page.getByRole("list", { name: "Ramp", exact: true });
  await ramp.getByText("1 alternative").click();
  await ramp.getByRole("button", { name: "Swap in Sol Ring" }).click();
  await expect(ramp.getByText("In place of Solemn Simulacrum")).toBeVisible();
  await page.getByRole("button", { name: "Skip Counterspell" }).click();
  await expect(page.getByText("Skipped: the slot stays open.")).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual([
    "1 Talrand, Sky Summoner",
    "97 Island",
  ]);

  await page.getByRole("button", { name: "Add 1 card", exact: true }).click();
  await expect(page.getByText("Added to the deck: 1 card.")).toBeVisible();

  expect(await storedRows(page.request, deckId)).toEqual([
    "1 Sol Ring",
    "1 Talrand, Sky Summoner",
    "97 Island",
  ]);
});

test("refuses a card that left the collection since the proposal", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  const deckId = await seededDeck.create({
    name: `Sold ${testInfo.testId}`,
    cards: TWO_SLOTS,
  });
  for (const card of OWNED) await seededCollection.add(card);
  await suppressOnboarding(page);
  await page.goto(`/decks/${deckId}/complete`);
  const addAll = page.getByRole("button", { name: "Add 2 cards" });
  await expect(addAll).toBeVisible();
  await deleteCollectionCardsThroughApi(
    page.request,
    new Set(["Counterspell"])
  );

  await addAll.click();

  await expect(
    page.getByText(/^Nothing was added: a proposed card no longer fits/)
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual([
    "1 Talrand, Sky Summoner",
    "97 Island",
  ]);
});

test("shows a slot's choices on a phone in French", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const deckId = await seededDeck.create({
    name: `Choix ${testInfo.testId}`,
    cards: TWO_SLOTS,
  });
  for (const card of OWNED) await seededCollection.add(card);
  await suppressOnboarding(page);
  await page.goto(`/fr/decks/${deckId}/complete`);
  await page.getByText("1 autre choix").click();
  await page.getByRole("button", { name: "Passer Counterspell" }).click();
  await expect(page.getByText("Passée : la place reste libre.")).toBeVisible();

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await testInfo.attach("choices on a phone", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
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
