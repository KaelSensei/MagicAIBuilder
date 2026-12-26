/**
 * "I bought this precon" (I-17): a signed-in player adds a box to their
 * collection from its page, and takes exactly that back.
 *
 * The collection is one per account, so every name of the box is booked for
 * deletion before the add. The Scryfall stand-in answers the cards from the
 * committed list.
 *
 * @module e2e/bought-precon.authed
 */
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  deckCardRow,
  openDeckInListView,
  suppressOnboarding,
  waitForBuilder,
} from "./helpers";

const PAGE = "/precons/fdc-calling-all-angels";
const [HELD_ID, , HELD] = CALLING_ALL_ANGELS.main[0];
const [, , COMMANDER] = CALLING_ALL_ANGELS.commander;
const NAMES = [CALLING_ALL_ANGELS.commander, ...CALLING_ALL_ANGELS.main].map(
  ([, , name]) => name
);

/** The quantity field of a collection row, found through the page's search. */
async function ownedOf(page: Page, name: string) {
  await page.goto("/collection");
  await page
    .getByRole("textbox", { name: "Search your collection…" })
    .fill(name);
  return page.getByRole("spinbutton", { name: `Quantity owned for ${name}` });
}

async function addBox(page: Page): Promise<void> {
  await page.goto(PAGE);
  await page.getByRole("button", { name: "I bought this precon" }).click();
  await expect(
    page.getByText("100 cards added to your collection.")
  ).toBeVisible();
}

test("a player adds the box, sees it in their collection, and undoes it without losing a card they had", async ({
  page,
  context,
  seededCollection,
}) => {
  await suppressOnboarding(page);
  NAMES.forEach(seededCollection.adoptName);
  await seededCollection.add({
    scryfallId: HELD_ID,
    name: HELD,
    quantity: 3,
  });

  await addBox(page);

  // Another tab: the undo lives as long as the precon's page.
  const collection = await context.newPage();
  await expect(await ownedOf(collection, HELD)).toHaveValue("4");
  await expect(await ownedOf(collection, COMMANDER)).toHaveValue("1");

  await page.getByRole("button", { name: "Undo this add" }).click();
  await expect(
    page.getByText("100 cards taken back out of your collection.")
  ).toBeVisible();

  await expect(await ownedOf(collection, HELD)).toHaveValue("3");
  await expect(await ownedOf(collection, COMMANDER)).toHaveCount(0);
});

test("a copy opened after the add starts as owned", async ({
  page,
  seededCollection,
  seededDeck,
}) => {
  await suppressOnboarding(page);
  NAMES.forEach(seededCollection.adoptName);
  await addBox(page);

  await page.getByRole("button", { name: "Open as my own deck" }).click();
  await expect(page).toHaveURL(/\/builder\/(?!guest)[^/]+$/);
  const deckId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  seededDeck.adopt(deckId);
  await waitForBuilder(page);
  await openDeckInListView(page, deckId);

  await expect(deckCardRow(page, HELD)).toBeVisible();
  await expect(page.getByTitle(/^Owned: 1 copy/).first()).toBeVisible();
  // No basic land carries a mark, and every other card of the box is owned.
  await expect(page.getByTitle(/^Buy:/)).toHaveCount(0);
});
