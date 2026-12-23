/**
 * The in-deck filter (I-37 slice 6): a player types a word or picks a value,
 * sees only those cards of the open deck, and finds the whole deck again after
 * a reload. Typing in the field sets off no single-key shortcut.
 *
 * @module e2e/deck-filter
 */
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  deckCardRow,
  fixtureCards,
  openDeckInListView,
  waitForBuilder,
  type DeckSeed,
} from "./helpers";

/** Twelve creatures, a Sol Ring and eight Forests. */
const DECK: DeckSeed = {
  name: "Deck Filter",
  cards: [
    ...fixtureCards(12),
    {
      scryfallId: "00000000-0000-4000-8000-000000000501",
      name: "Sol Ring",
      manaCost: "{1}",
      cmc: 1,
      category: "ramp",
      typeLine: "Artifact",
      colorIdentity: [],
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000502",
      name: "Forest",
      manaCost: "",
      cmc: 0,
      quantity: 8,
      category: "land",
      typeLine: "Basic Land — Forest",
      colorIdentity: ["G"],
    },
  ],
};

/** Opens the filter's fields and returns the text one. */
async function openFilter(page: Page) {
  await page.getByRole("button", { name: "Find a card" }).click();
  const text = page.getByRole("searchbox", {
    name: "Name, type or rules text",
  });
  await expect(text).toBeFocused();
  return text;
}

test.describe("Find a card inside the open deck", () => {
  test("narrows the list by words and by value, and shows the whole deck after a reload", async ({
    page,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await openDeckInListView(page, deckId);
    await page.getByRole("button", { name: /^Lands ?8/ }).click();
    await expect(deckCardRow(page, "Forest")).toHaveCount(0);

    await (await openFilter(page)).pressSequentially("forest");

    // The folded group opens for its match.
    await expect(deckCardRow(page, "Forest")).toBeVisible();
    await expect(deckCardRow(page, "Sol Ring")).toHaveCount(0);
    await expect(page.getByText("Showing 8 of 21")).toBeVisible();

    await page.getByRole("button", { name: "Clear all" }).click();
    await page
      .getByRole("combobox", { name: "Type", exact: true })
      .selectOption("Artifact");
    await expect(deckCardRow(page, "Sol Ring")).toBeVisible();
    await expect(deckCardRow(page, "Fixture Card 0")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("deck-filter.png") });

    await page.reload();
    await waitForBuilder(page);

    await expect(deckCardRow(page, "Fixture Card 0")).toBeVisible();
    await expect(page.getByText(/^Showing/)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^Lands ?8/ })
    ).toHaveAttribute("aria-expanded", "false");
  });

  test("types every letter in the field, and opens nothing else", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(DECK);
    await openDeckInListView(page, deckId);
    const text = await openFilter(page);

    await text.pressSequentially("?/abcdefghijklmnopqrstuvwxyz");

    await expect(text).toHaveValue("?/abcdefghijklmnopqrstuvwxyz");
    await expect(text).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByText("No card in the main deck matches the filters.")
    ).toBeVisible();
  });
});
