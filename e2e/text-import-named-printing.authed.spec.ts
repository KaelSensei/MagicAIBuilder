/**
 * A pasted decklist line that names its printing, `(SET) number`, imports that
 * printing; a line whose printing Scryfall does not find is imported by its
 * name, and the preview says so first (I-62 slice 1).
 *
 * @module e2e/text-import-named-printing
 */
import { expect, test } from "./fixtures";
import { getThroughApi, openBuilder } from "./helpers";

const NAMED_SOL_RING = "00000000-0000-4000-8000-000000000263";
const USUAL_SIGNET = "00000000-0000-4000-8000-000000000331";

/** One collection answer: the printing asked for by set and number, or the card asked for by name. */
function answerFor(postData: string) {
  const card = { cmc: 1, type_line: "Artifact", color_identity: [] };
  return postData.includes("collector_number")
    ? {
        data: [
          {
            ...card,
            id: NAMED_SOL_RING,
            name: "Sol Ring",
            set: "c21",
            collector_number: "263",
          },
        ],
        not_found: [{ set: "eld", collector_number: "9999" }],
      }
    : {
        data: [{ ...card, id: USUAL_SIGNET, name: "Arcane Signet" }],
        not_found: [],
      };
}

test("a pasted list imports the printing a line names, and says which line fell back to its name", async ({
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
      body: JSON.stringify({
        object: "list",
        ...answerFor(route.request().postData() ?? ""),
      }),
    })
  );

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox")
    .fill("1 Sol Ring (C21) 263\n1 Arcane Signet (ELD) 9999");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();

  await expect(
    dialog.getByText(
      "Printing not found for these cards, matched by name instead (1):"
    )
  ).toBeVisible();
  // Exact: the text box holds the same line among others.
  await expect(
    dialog.getByText("Arcane Signet (ELD) 9999", { exact: true })
  ).toBeVisible();

  await dialog.getByRole("button", { name: "Import this preview" }).click();
  await expect(
    dialog.getByText("Successfully imported 2 cards.")
  ).toBeVisible();

  const saved = await getThroughApi(request, `/api/decks/${deckId}`);
  expect(saved.ok()).toBe(true);
  const deck: {
    cards: readonly { name: string; scryfallId: string }[];
  } = await saved.json();
  expect(
    deck.cards
      .map((card) => `${card.name} ${card.scryfallId}`)
      .toSorted((left, right) => left.localeCompare(right))
  ).toEqual([`Arcane Signet ${USUAL_SIGNET}`, `Sol Ring ${NAMED_SOL_RING}`]);
});
