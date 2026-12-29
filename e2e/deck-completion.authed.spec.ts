/**
 * Completing a deck from the collection (I-76): from the deck list, the page proposes an owned card
 * with its reason, and its button puts it in the deck. One button adds the whole proposal after
 * saving the deck, and takes it back without losing a later change, even after a reload (8.1, 8.2). A card
 * can be swapped for another owned one, or skipped, before anything is written (7.1).
 *
 * A player may ask for six proposals a minute and every test here is the same player, so a journey
 * checks several things on one proposal. The last test presses "Try again" until the minute is over.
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
  await expect(
    page.getByText(
      /^Cards you own: \d+ of 1 now → \d+ of \d+ with these cards\./
    )
  ).toBeVisible();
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
    page.getByText(/^The deck has changed since, so nothing is undone yet/)
  ).toBeVisible();
  await expect(page.getByText("Sol Ring: 1 → 0")).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual(
    [...completed, "1 Added Elsewhere"].sort()
  );

  // The add can still be taken back from a page opened later.
  await page.reload();
  const last = page.getByRole("region", {
    name: /^Last cards added from your collection/,
  });
  await expect(last).toContainText(`Sol Ring, Island ×${islands}`);
  await testInfo.attach("last add after a reload", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await last
    .getByRole("button", { name: "Take back this last addition" })
    .click();
  // The page names the version its own add left, so the later change is announced first.
  await last.getByRole("button", { name: "Take these cards back" }).click();
  await expect(
    page.getByText(/^Undone, and your later changes are kept/)
  ).toBeVisible();
  await expect(last).toBeHidden();
  expect(await storedRows(page.request, deckId)).toEqual([
    "1 Added Elsewhere",
    "1 Talrand, Sky Summoner",
  ]);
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

  // A card sold since the proposal is refused by the server, whatever the page still shows.
  await deleteCollectionCardsThroughApi(
    page.request,
    new Set(["Counterspell"])
  );
  await page.getByRole("button", { name: "Put back Counterspell" }).click();
  await page
    .getByRole("button", { name: "Add Counterspell", exact: true })
    .click();
  await expect(
    page.getByText(/^Counterspell was not added: it no longer fits/)
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).not.toContain(
    "1 Counterspell"
  );
});

/**
 * 62 copies of a card a deck may hold any number of (CR 903.5b), and no land: 35 slots are kept for
 * basic lands, which leaves the same two. The page reads the row as stored, so the id is made up.
 */
const TWO_SLOTS_AND_LANDS: readonly DeckCardSeed[] = [
  TALRAND,
  {
    scryfallId: "00000000-0000-4000-8000-000000000062",
    name: "Persistent Petitioners",
    typeLine: "Creature — Human Advisor",
    oracleText:
      "A deck can have any number of cards named Persistent Petitioners.",
    colorIdentity: ["U"],
    category: "creature",
    quantity: 62,
  },
];

test("fits a phone in French, a slot's choices open", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const deckId = await seededDeck.create({
    name: `Phone ${testInfo.testId}`,
    cards: TWO_SLOTS_AND_LANDS,
  });
  for (const card of OWNED) await seededCollection.add(card);
  await suppressOnboarding(page);

  await page.goto(`/fr/decks/${deckId}/complete`);
  const ramp = page.getByRole("button", { name: "Ajouter Solemn Simulacrum" });
  const retry = page.getByRole("button", { name: "Réessayer" });
  // The tests before this one may have spent the player's six proposals of the minute.
  await expect(async () => {
    await expect(ramp.or(retry)).toBeVisible();
    if (await retry.isVisible()) await retry.click();
    await expect(ramp).toBeVisible({ timeout: 3_000 });
  }).toPass({ intervals: [10_000], timeout: 80_000 });
  await expect(
    page.getByRole("button", { name: "Ajouter Island ×35" })
  ).toBeVisible();
  await testInfo.attach("phone, first proposal", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  await page.getByText("1 autre choix").click();
  await page.getByRole("button", { name: "Prendre Sol Ring" }).click();
  await expect(
    page.getByRole("button", { name: "Ajouter Sol Ring" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Passer Counterspell" }).click();
  await expect(page.getByText("Passée : la place reste libre.")).toBeVisible();
  await testInfo.attach("phone", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });

  await page.setViewportSize({ width: 360, height: 780 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});
