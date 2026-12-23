/**
 * A list copied from another deck site comes in whole: the card marked `*CMDR*` becomes the
 * commander, and a tagged card is found, the preview naming the tags it leaves out (I-62 slice 1).
 *
 * @module e2e/text-import-site-marks
 */
import { expect, test } from "./fixtures";
import { getThroughApi, openBuilder } from "./helpers";

/** Scryfall's answer to the import's lookup by name, which the browser sends. */
const FOUND_CARDS = {
  object: "list",
  not_found: [],
  data: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Talrand, Sky Summoner",
      cmc: 4,
      type_line: "Legendary Creature — Merfolk Wizard",
      color_identity: ["U"],
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      name: "Sol Ring",
      cmc: 1,
      type_line: "Artifact",
      color_identity: [],
    },
  ],
};

test("a pasted list seats its marked commander, and its preview names the tags left out", async ({
  page,
  request,
  seededDeck,
}) => {
  await openBuilder(page);
  const deckId = page.url().split("/").at(-1);
  if (!deckId) throw new Error("Builder did not open a deck");
  // Created through the "New Deck" button, so the fixture only deletes it.
  seededDeck.adopt(deckId);
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(FOUND_CARDS),
    })
  );

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox")
    .fill("1x Talrand, Sky Summoner *CMDR*\n1 Sol Ring #Ramp #!Staple");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();

  await expect(
    dialog.getByText("Commanders: Talrand, Sky Summoner")
  ).toBeVisible();
  await expect(
    dialog.getByText(
      "Tags and labels left out, a deck does not keep them (1 card): #Ramp, #!Staple"
    )
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Import this preview" }).click();
  await expect(
    dialog.getByText("Successfully imported 2 cards.")
  ).toBeVisible();

  const saved = await getThroughApi(request, `/api/decks/${deckId}`);
  expect(saved.ok()).toBe(true);
  const deck: {
    cards: readonly { name: string; isCommander: boolean }[];
  } = await saved.json();
  expect(
    deck.cards
      .map((card) => ({ name: card.name, isCommander: card.isCommander }))
      .toSorted((left, right) => left.name.localeCompare(right.name))
  ).toEqual([
    { name: "Sol Ring", isCommander: false },
    { name: "Talrand, Sky Summoner", isCommander: true },
  ]);
});
