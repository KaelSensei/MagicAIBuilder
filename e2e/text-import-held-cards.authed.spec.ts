/**
 * A pasted decklist adds to the rows the deck already holds: basic lands join
 * the row in full (CR 903.5b exempts them from the singleton rule) and the
 * preview says so first, a card
 * takes the copies that fit and the result says how many, and undo returns
 * the row to the number it held.
 *
 * @module e2e/text-import-held-cards
 */
import { expect, test } from "./fixtures";
import { getThroughApi, openDeckInListView } from "./helpers";

const FOREST = {
  scryfallId: "00000000-0000-4000-8000-000000000277",
  name: "Forest",
  typeLine: "Basic Land — Forest",
};
const SOL_RING = {
  scryfallId: "00000000-0000-4000-8000-000000000263",
  name: "Sol Ring",
  typeLine: "Artifact",
};

/** Scryfall's answer for the two cards, whatever the lookup asks. */
const COLLECTION = {
  object: "list",
  not_found: [],
  data: [FOREST, SOL_RING].map(({ scryfallId, name, typeLine }) => ({
    id: scryfallId,
    name,
    type_line: typeLine,
    cmc: 0,
    color_identity: [],
  })),
};

test("a pasted list adds its copies to the rows the deck holds, says which were cut, and undo takes them back", async ({
  page,
  request,
  seededDeck,
}) => {
  const deckId = await seededDeck.create({
    name: "Held Cards",
    cards: [{ ...FOREST, category: "land", quantity: 5 }],
  });
  /** The deck's saved rows, as `"<copies> <name>"`, sorted by name. */
  const savedRows = async () => {
    const saved = await getThroughApi(request, `/api/decks/${deckId}`);
    const deck: {
      cards: readonly { name: string; quantity: number }[];
    } = await saved.json();
    return deck.cards
      .toSorted((left, right) => left.name.localeCompare(right.name))
      .map((card) => `${card.quantity} ${card.name}`);
  };
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(COLLECTION),
    })
  );
  await openDeckInListView(page, deckId);

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog.getByRole("textbox").fill("3 Sol Ring\n10 Forest");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();
  await expect(
    dialog.getByText("Forest: 5 in the deck, 10 more, 15 after the import")
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Import this preview" }).click();

  await expect(
    dialog.getByText("Successfully imported 11 cards.")
  ).toBeVisible();
  await expect(
    dialog.getByText(
      "Sol Ring: 1 of 3 added, its copy limit for Commander is reached"
    )
  ).toBeVisible();
  expect(await savedRows()).toEqual(["15 Forest", "1 Sol Ring"]);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.keyboard.press("Control+z");
  await expect.poll(savedRows).toEqual(["5 Forest", "1 Sol Ring"]);
});
