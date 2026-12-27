/**
 * Replacing one card of a deck with a card the player owns (I-76 slice 10): from the row's menu, the
 * window proposes an owned card with its reason, one press swaps it in and the replaced card waits in
 * Considering, one press puts the row back.
 *
 * The question and the swap have request budgets of their own, so nothing here spends the six
 * proposals a minute of `deck-completion.authed.spec.ts`.
 *
 * Scryfall is the stand-in: Counterspell is in its recorded cards. The replaced card is read as
 * stored in the deck, so its printing id is made up.
 *
 * @module e2e/owned-substitute
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  getThroughApi,
  openDeckInListView,
  type DeckCardSeed,
} from "./helpers";

const CARDS: readonly DeckCardSeed[] = [
  {
    scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
    name: "Talrand, Sky Summoner",
    typeLine: "Legendary Creature — Merfolk Wizard",
    category: "commander",
    colorIdentity: ["U"],
    cmc: 4,
    isCommander: true,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000076",
    name: "Cancel",
    typeLine: "Instant",
    oracleText: "Counter target spell.",
    category: "removal",
    colorIdentity: ["U"],
    cmc: 3,
  },
];
const COUNTERSPELL = {
  scryfallId: "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
  name: "Counterspell",
};

interface StoredRow {
  readonly id: string;
  readonly name: string;
  readonly zone: string;
}

/** The rows of the stored deck, in the database's words. */
async function storedRows(
  request: APIRequestContext,
  deckId: string
): Promise<readonly StoredRow[]> {
  const deck: { cards: readonly StoredRow[] } = await (
    await getThroughApi(request, `/api/decks/${deckId}`)
  ).json();
  return deck.cards
    .map(({ id, name, zone }) => ({ id, name, zone }))
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
}

const fitsTheScreen = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  );

test("swaps a card for an owned one from its row, and puts the row back", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const deckId = await seededDeck.create({
    name: `Substitute ${testInfo.testId}`,
    cards: CARDS,
  });
  await seededCollection.add(COUNTERSPELL);
  const before = await storedRows(page.request, deckId);
  await openDeckInListView(page, deckId);

  await page.getByRole("button", { name: "More actions for Cancel" }).click();
  await page
    .getByRole("menuitem", { name: "Replace with a card I own…" })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "A card you own in place of Cancel",
  });
  const swapIn = dialog.getByRole("button", { name: "Swap in Counterspell" });
  await expect(swapIn).toBeVisible();
  await expect(dialog).toContainText(
    "Does the same job: Removal and counterspells"
  );
  await expect(dialog).toContainText("Mana value 2, against 3 for Cancel");
  // The row's hover preview does not cover the dialog it opened.
  await dialog.getByRole("heading").first().hover();
  await expect(page.getByRole("img", { name: "Cancel" })).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("owned-substitute-1280.png"),
  });
  expect(await storedRows(page.request, deckId)).toEqual(before);

  await swapIn.click();
  await expect(
    dialog.getByText(/^Counterspell is in the deck in place of Cancel\./)
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).toMatchObject([
    { name: "Cancel", zone: "maybeboard" },
    { name: "Counterspell", zone: "main" },
    { name: "Talrand, Sky Summoner" },
  ]);

  await dialog.getByRole("button", { name: "Undo the swap" }).click();
  await expect(
    dialog.getByText("Undone: the deck is back as it was saved.")
  ).toBeVisible();
  expect(await storedRows(page.request, deckId)).toEqual(before);

  // Swapped again and closed: the builder shows the deck as stored.
  await swapIn.click();
  await expect(
    dialog.getByRole("button", { name: "Undo the swap" })
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "More actions for Counterspell" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "More actions for Cancel" })
  ).toBeHidden();
});

test("fits a phone in French", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const deckId = await seededDeck.create({
    name: `Substitute phone ${testInfo.testId}`,
    cards: CARDS,
  });
  await seededCollection.add(COUNTERSPELL);
  // The builder remembers the list view, which only a wide window has a button for.
  await openDeckInListView(page, deckId);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/fr/builder/${deckId}`);

  await page.getByRole("button", { name: "Actions pour Cancel" }).click();
  await page
    .getByRole("button", { name: "Plus d’actions pour Cancel" })
    .click();
  await page
    .getByRole("menuitem", { name: "Remplacer par une carte que je possède…" })
    .click();
  const swapIn = page.getByRole("button", { name: "Prendre Counterspell" });
  await expect(swapIn).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("owned-substitute-390.png"),
  });
  expect(await fitsTheScreen(page)).toBe(true);

  await page.setViewportSize({ width: 360, height: 780 });
  await expect(swapIn).toBeInViewport();
  expect(await fitsTheScreen(page)).toBe(true);
});
