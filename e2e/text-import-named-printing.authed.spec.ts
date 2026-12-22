/**
 * An import keeps the printing its source names: a pasted line's `(SET) number`,
 * foil mark or not, or the one a deck site's answer gives. A card whose printing
 * Scryfall does not find is imported by its name, and the preview says so first
 * (I-62 slice 1).
 *
 * @module e2e/text-import-named-printing
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { getThroughApi, openBuilder } from "./helpers";

const NAMED_SOL_RING = "00000000-0000-4000-8000-000000000263";
const USUAL_SIGNET = "00000000-0000-4000-8000-000000000331";

/** One collection answer: the printing asked for by set and number, or the card asked for by name. */
function answerFor(postData: string) {
  const card = { cmc: 1, type_line: "Artifact", color_identity: [] };
  return postData.includes("collector_number") ||
    postData.includes(NAMED_SOL_RING)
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

/** Answers the browser's Scryfall lookups with {@link answerFor}. */
async function answerLookups(page: Page): Promise<void> {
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
}

/** The saved deck's cards, as `"<name> <Scryfall id>"`, by name. */
async function savedCards(
  request: APIRequestContext,
  deckId: string
): Promise<readonly string[]> {
  const saved = await getThroughApi(request, `/api/decks/${deckId}`);
  expect(saved.ok()).toBe(true);
  const deck: {
    cards: readonly { name: string; scryfallId: string }[];
  } = await saved.json();
  return deck.cards
    .map((card) => `${card.name} ${card.scryfallId}`)
    .toSorted((left, right) => left.localeCompare(right));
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
  await answerLookups(page);

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox")
    .fill("1 Sol Ring (C21) 263 *F*\n1 Arcane Signet (ELD) 9999");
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

  expect(await savedCards(request, deckId)).toEqual([
    `Arcane Signet ${USUAL_SIGNET}`,
    `Sol Ring ${NAMED_SOL_RING}`,
  ]);
});

test("a deck fetched from a site keeps the printing the site names, and says which card fell back to its name", async ({
  page,
  request,
  seededDeck,
}) => {
  const siteCard = {
    quantity: 1,
    isCommander: false,
    isPartner: false,
    zone: "main",
  };
  await openBuilder(page);
  const deckId = page.url().split("/").at(-1);
  if (!deckId) throw new Error("Builder did not open a deck");
  // Created through the "New Deck" button, so the fixture only deletes it.
  seededDeck.adopt(deckId);
  await answerLookups(page);
  await page.route("**/api/import/url", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        name: "Rings",
        source: "archidekt",
        ignored: [],
        cards: [
          {
            ...siteCard,
            name: "Sol Ring",
            printing: { scryfallId: NAMED_SOL_RING },
          },
          {
            ...siteCard,
            name: "Arcane Signet",
            printing: { setCode: "eld", collectorNumber: "9999" },
          },
        ],
      }),
    })
  );

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog.getByRole("button", { name: "From URL" }).click();
  await dialog
    .getByRole("textbox", { name: /publicId/ })
    .fill("https://archidekt.com/decks/25314868");
  await dialog.getByRole("button", { name: "Import", exact: true }).click();

  await expect(dialog.getByText("Arcane Signet (ELD) 9999")).toBeVisible();
  await dialog.getByRole("button", { name: "Import this preview" }).click();
  await expect(dialog.getByText(/2 cards added/)).toBeVisible();
  // The card that fell back is still listed once the deck holds it.
  await expect(dialog.getByText("Arcane Signet (ELD) 9999")).toBeVisible();

  expect(await savedCards(request, deckId)).toEqual([
    `Arcane Signet ${USUAL_SIGNET}`,
    `Sol Ring ${NAMED_SOL_RING}`,
  ]);
});
