/**
 * The in-deck filter (I-37 slice 6): a player types a word or picks a value,
 * sees only those cards of the open deck, and finds the whole deck again after
 * a reload. A card of another zone is one press away. A figure pressed in the
 * statistics shows its cards the same way. Typing in the field sets off no single-key shortcut.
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

  test("says in which zone a card is, goes there in one press, and selects only what shows", async ({
    page,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create({
      name: "Deck Filter Zones",
      cards: [
        ...(DECK.cards ?? []),
        {
          scryfallId: "00000000-0000-4000-8000-000000000503",
          name: "Naturalize",
          category: "removal",
          typeLine: "Instant",
          zone: "sideboard",
        },
        {
          scryfallId: "00000000-0000-4000-8000-000000000504",
          name: "Duress",
          category: "removal",
          typeLine: "Sorcery",
          zone: "sideboard",
        },
      ],
    });
    await openDeckInListView(page, deckId);

    await (await openFilter(page)).fill("naturalize");

    const sideboard = page.getByRole("button", { name: /^Sideboard \(/ });
    await expect(sideboard).toHaveAccessibleName("Sideboard (2), 1 card found");
    await page
      .getByRole("button", { name: "Show 1 card in the Sideboard" })
      .click();

    await expect(sideboard).toBeFocused();
    await expect(deckCardRow(page, "Naturalize")).toBeVisible();
    await expect(deckCardRow(page, "Duress")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("deck-filter-zone.png") });

    // The bulk move takes the card on screen, and leaves the hidden one.
    await page.getByRole("button", { name: "Select all" }).click();
    await page
      .getByRole("region", { name: "Selected cards" })
      .getByRole("button", { name: "→ Main" })
      .click();
    await expect(sideboard).toHaveAccessibleName("Sideboard (1), no card found");
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(deckCardRow(page, "Duress")).toBeVisible();
    await expect(deckCardRow(page, "Naturalize")).toHaveCount(0);
  });

  test("shows in the deck the cards of a figure pressed in the statistics", async ({
    page,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await openDeckInListView(page, deckId);

    await page
      .getByRole("button", { name: "Show in the deck: 8 lands" })
      .click();

    await expect(page.getByText("Showing 8 of 21")).toBeVisible();
    await expect(deckCardRow(page, "Forest")).toBeVisible();
    await expect(deckCardRow(page, "Sol Ring")).toHaveCount(0);
    const chip = page.getByRole("button", {
      name: "Remove the filter Type: Land",
    });
    await expect(chip).toBeFocused();
    await page.screenshot({ path: testInfo.outputPath("deck-figure.png") });

    await page
      .getByRole("button", { name: /^Show in the deck: Ramp\b/ })
      .click();
    await expect(page.getByText("Showing 1 of 21")).toBeVisible();
    await expect(deckCardRow(page, "Sol Ring")).toBeVisible();

    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(deckCardRow(page, "Forest")).toBeVisible();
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
